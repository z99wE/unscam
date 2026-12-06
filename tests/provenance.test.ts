import { describe, expect, it } from 'vitest';
import {
  MAX_IMAGE_BYTES,
  describeImage,
  detectImageFormat,
  formatBytes,
  inspectImage,
  validateImageFile,
} from '../src/lib/provenance';

/* ------------------------------------------------------------------------- */
/* Fixture builders — hand-rolled so the tests need no binary assets.        */
/* ------------------------------------------------------------------------- */

function ascii(text: string): Uint8Array {
  return Uint8Array.from(Array.from(text, (character) => character.charCodeAt(0)));
}

function join(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function u16be(value: number): Uint8Array {
  return Uint8Array.from([(value >> 8) & 0xff, value & 0xff]);
}

function u16le(value: number): Uint8Array {
  return Uint8Array.from([value & 0xff, (value >> 8) & 0xff]);
}

function u32be(value: number): Uint8Array {
  return Uint8Array.from([(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]);
}

function u32le(value: number): Uint8Array {
  return Uint8Array.from([value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff]);
}

function u24le(value: number): Uint8Array {
  return Uint8Array.from([value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff]);
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  // The parser does not verify CRCs, so zeroes keep the fixture small.
  return join(u32be(data.length), ascii(type), data, new Uint8Array(4));
}

function png(width: number, height: number, chunks: Array<{ type: string; data: Uint8Array }> = []): Uint8Array {
  const signature = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = join(u32be(width), u32be(height), Uint8Array.from([8, 6, 0, 0, 0]));
  return join(
    signature,
    pngChunk('IHDR', ihdr),
    ...chunks.map((chunk) => pngChunk(chunk.type, chunk.data)),
    pngChunk('IEND', new Uint8Array(0))
  );
}

function jpegSegment(marker: number, payload: Uint8Array): Uint8Array {
  return join(Uint8Array.from([0xff, marker]), u16be(payload.length + 2), payload);
}

function exifApp1(entries: Array<{ tag: number; value: string }>): Uint8Array {
  const values = entries.map((entry) => ascii(`${entry.value}\0`));
  const ifdOffset = 8;
  const ifdSize = 2 + entries.length * 12 + 4;
  let dataOffset = ifdOffset + ifdSize;

  const entryBytes: Uint8Array[] = [u16le(entries.length)];
  entries.forEach((entry, index) => {
    const block = values[index] ?? new Uint8Array(0);
    entryBytes.push(u16le(entry.tag), u16le(2), u32le(block.length), u32le(dataOffset));
    dataOffset += block.length;
  });
  entryBytes.push(u32le(0));

  const tiff = join(ascii('II'), u16le(42), u32le(ifdOffset), ...entryBytes, ...values);
  return jpegSegment(0xe1, join(ascii('Exif'), Uint8Array.from([0, 0]), tiff));
}

function jpeg(
  width: number,
  height: number,
  segments: Uint8Array[] = [],
  withDimensions = true
): Uint8Array {
  const sofPayload = join(
    Uint8Array.from([8]),
    u16be(height),
    u16be(width),
    Uint8Array.from([3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1])
  );
  return join(
    Uint8Array.from([0xff, 0xd8]),
    ...segments,
    ...(withDimensions ? [jpegSegment(0xc0, sofPayload)] : []),
    Uint8Array.from([0xff, 0xd9])
  );
}

function webpVp8x(width: number, height: number): Uint8Array {
  const payload = join(Uint8Array.from([0, 0, 0, 0]), u24le(width - 1), u24le(height - 1));
  const chunk = join(ascii('VP8X'), u32le(payload.length), payload);
  return join(ascii('RIFF'), u32le(4 + chunk.length), ascii('WEBP'), chunk);
}

function gif(width: number, height: number): Uint8Array {
  return join(ascii('GIF89a'), u16le(width), u16le(height), Uint8Array.from([0, 0, 0]));
}

/* ------------------------------------------------------------------------- */

describe('format detection', () => {
  it('recognises the four formats the checker accepts', () => {
    expect(detectImageFormat(png(1, 1))).toBe('png');
    expect(detectImageFormat(jpeg(1, 1))).toBe('jpeg');
    expect(detectImageFormat(webpVp8x(1, 1))).toBe('webp');
    expect(detectImageFormat(gif(1, 1))).toBe('gif');
    expect(detectImageFormat(ascii('not an image'))).toBe('unknown');
    expect(detectImageFormat(new Uint8Array(0))).toBe('unknown');
  });
});

describe('screenshots and stripped files', () => {
  it('flags a phone-sized PNG as a screenshot without claiming it is fake', () => {
    const report = inspectImage(png(1170, 2532));
    expect(report.kind).toBe('screenshot');
    expect(report.confidence).toBe('low');
    expect(report.dimensions).toEqual({ width: 1170, height: 2532 });
    expect(report.signals.map((signal) => signal.id)).toContain('screenshot-size');
    expect(report.signals.map((signal) => signal.id)).toContain('stripped-metadata');
    expect(report.summary).toMatch(/screenshot/i);
  });

  it('keeps a stripped JPEG honest: unknown origin, no accusation', () => {
    const report = inspectImage(jpeg(800, 600));
    expect(report.kind).toBe('unknown');
    expect(report.dimensions).toEqual({ width: 800, height: 600 });
    const stripped = report.signals.find((signal) => signal.id === 'stripped-metadata');
    expect(stripped?.severity).toBe('low');
    expect(report.limitations.join(' ')).toMatch(/not proof of authenticity/i);
  });

  it('uses GIF logical screen dimensions', () => {
    const report = inspectImage(gif(1080, 1920));
    expect(report.dimensions).toEqual({ width: 1080, height: 1920 });
    expect(report.kind).toBe('screenshot');
  });
});

describe('AI-generated provenance', () => {
  it('detects a generator signature in a PNG text chunk', () => {
    const report = inspectImage(
      png(1024, 1024, [{ type: 'tEXt', data: ascii('Software\0Midjourney v6.1') }])
    );
    expect(report.kind).toBe('ai-generated');
    expect(report.confidence).toBe('high');
    expect(report.generator).toBe('Midjourney');
    expect(report.signals.some((signal) => signal.id === 'generator-midjourney')).toBe(true);
  });

  it('treats a signed trainedAlgorithmicMedia claim as strong evidence', () => {
    const manifest = ascii('c2pa manifest trainedAlgorithmicMedia');
    const report = inspectImage(png(1024, 1536, [{ type: 'caBX', data: manifest }]));
    expect(report.kind).toBe('ai-generated');
    expect(report.confidence).toBe('high');
    expect(report.signals.some((signal) => signal.id === 'c2pa-trained-media')).toBe(true);
  });

  it('describes a generator-sized unknown file as a weak hint, not a verdict', () => {
    const report = inspectImage(png(1024, 1024));
    expect(report.kind).toBe('ai-generated');
    expect(report.confidence).toBe('low');
    const size = report.signals.find((signal) => signal.id === 'generator-size');
    expect(size?.severity).toBe('low');
    expect(size?.explanation).toMatch(/weak hint/i);
  });

  it('does not confuse a camera capture with generated media', () => {
    const exif = exifApp1([
      { tag: 0x010f, value: 'Apple' },
      { tag: 0x0110, value: 'iPhone 15 Pro' },
    ]);
    const report = inspectImage(jpeg(4032, 3024, [exif]));
    expect(report.kind).toBe('camera');
    expect(report.camera).toBe('Apple iPhone 15 Pro');
    expect(report.kind).not.toBe('ai-generated');
  });
});

describe('edited files', () => {
  it('names the editor and downgrades capture provenance', () => {
    const exif = exifApp1([
      { tag: 0x010f, value: 'Canon' },
      { tag: 0x0110, value: 'EOS R6' },
      { tag: 0x0131, value: 'Adobe Photoshop 25.0' },
    ]);
    const report = inspectImage(jpeg(3000, 2000, [exif]));
    expect(report.kind).toBe('edited');
    expect(report.software).toBe('Adobe Photoshop 25.0');
    expect(report.signals.some((signal) => signal.id === 'software-tag')).toBe(true);
    expect(report.summary).toMatch(/not an untouched capture/i);
  });

  it('reads WebP canvas dimensions', () => {
    const report = inspectImage(webpVp8x(1024, 1024));
    expect(report.dimensions).toEqual({ width: 1024, height: 1024 });
    expect(report.kind).toBe('ai-generated');
    expect(report.confidence).toBe('low');
  });
});

describe('untrusted input', () => {
  it('never throws on truncated or random bytes', () => {
    const full = jpeg(1080, 1920, [exifApp1([{ tag: 0x010f, value: 'Sony' }])]);
    for (let cut = 0; cut < full.length; cut += 7) {
      expect(() => inspectImage(full.subarray(0, cut))).not.toThrow();
    }

    let seed = 123456789;
    const next = () => {
      seed = (seed * 1103515245 + 12345) & 0xffffffff;
      return (seed >>> 16) & 0xff;
    };
    for (let run = 0; run < 200; run += 1) {
      const noise = Uint8Array.from({ length: 64 }, next);
      expect(() => inspectImage(noise)).not.toThrow();
    }
  });

  it('validates size, emptiness and type before reading a file', () => {
    expect(validateImageFile({ name: 'a.png', size: 0, type: 'image/png' })).toMatch(/empty/i);
    expect(
      validateImageFile({ name: 'a.png', size: MAX_IMAGE_BYTES + 1, type: 'image/png' })
    ).toMatch(/limited to/i);
    expect(validateImageFile({ name: 'a.pdf', size: 100, type: 'application/pdf' })).toMatch(/JPEG/i);
    expect(validateImageFile({ name: 'a.png', size: 100, type: 'image/png' })).toBeNull();
    expect(validateImageFile({ name: 'a.png', size: 100, type: '' })).toBeNull();
  });
});

describe('presentation helpers', () => {
  it('formats sizes and file summaries', () => {
    expect(formatBytes(900)).toBe('900 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB');
    const report = inspectImage(png(1170, 2532));
    expect(describeImage(report)).toMatch(/PNG · 1170×2532/);
  });
});
