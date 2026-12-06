/**
 * Provenance check for images and screenshots.
 *
 * This is an evidence reader, not an AI-image detector. It parses the bytes the
 * user already has — EXIF, XMP, PNG chunks and C2PA/JUMBF markers — and reports
 * what the file itself claims about its origin. Everything runs in the browser:
 * no upload, no model call, no pixel inspection.
 *
 * The important honesty rule: stripped metadata is not proof of authenticity,
 * and a metadata match is not proof of fabrication. Every result carries that
 * limitation in the UI.
 */

export type ProvenanceKind = 'ai-generated' | 'edited' | 'camera' | 'screenshot' | 'unknown';

export type ProvenanceConfidence = 'high' | 'medium' | 'low';

export type ProvenanceSeverity = 'info' | 'low' | 'medium' | 'high';

export type ImageFormat = 'jpeg' | 'png' | 'webp' | 'gif' | 'unknown';

export interface ProvenanceSignal {
  id: string;
  severity: ProvenanceSeverity;
  title: string;
  /** The literal metadata fragment that triggered the signal. */
  evidence: string;
  explanation: string;
}

export interface ImageProvenance {
  kind: ProvenanceKind;
  confidence: ProvenanceConfidence;
  headline: string;
  summary: string;
  format: ImageFormat;
  mime: string;
  bytes: number;
  dimensions?: { width: number; height: number };
  generator?: string;
  camera?: string;
  software?: string;
  signals: ProvenanceSignal[];
  limitations: string[];
}

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/* ------------------------------------------------------------------------- */
/* Bounds-safe byte readers                                                  */
/* ------------------------------------------------------------------------- */

function u8(bytes: Uint8Array, index: number): number {
  return bytes[index] ?? 0;
}

function be16(bytes: Uint8Array, index: number): number {
  return (u8(bytes, index) << 8) | u8(bytes, index + 1);
}

function le16(bytes: Uint8Array, index: number): number {
  return u8(bytes, index) | (u8(bytes, index + 1) << 8);
}

function be32(bytes: Uint8Array, index: number): number {
  return (u8(bytes, index) << 24) | (u8(bytes, index + 1) << 16) | (u8(bytes, index + 2) << 8) | u8(bytes, index + 3);
}

function le24(bytes: Uint8Array, index: number): number {
  return u8(bytes, index) | (u8(bytes, index + 1) << 8) | (u8(bytes, index + 2) << 16);
}

function matches(bytes: Uint8Array, index: number, ascii: string): boolean {
  if (index < 0 || index + ascii.length > bytes.length) return false;
  for (let offset = 0; offset < ascii.length; offset += 1) {
    if (u8(bytes, index + offset) !== ascii.charCodeAt(offset)) return false;
  }
  return true;
}

/* ------------------------------------------------------------------------- */
/* Format sniffing                                                           */
/* ------------------------------------------------------------------------- */

export function detectImageFormat(bytes: Uint8Array): ImageFormat {
  if (matches(bytes, 0, '\x89PNG\r\n\x1a\n')) return 'png';
  if (u8(bytes, 0) === 0xff && u8(bytes, 1) === 0xd8) return 'jpeg';
  if (matches(bytes, 0, 'RIFF') && matches(bytes, 8, 'WEBP')) return 'webp';
  if (matches(bytes, 0, 'GIF87a') || matches(bytes, 0, 'GIF89a')) return 'gif';
  return 'unknown';
}

const MIME_BY_FORMAT: Record<ImageFormat, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  unknown: 'application/octet-stream',
};

/* ------------------------------------------------------------------------- */
/* EXIF / XMP (TIFF inside JPEG APP1, or PNG eXIf)                           */
/* ------------------------------------------------------------------------- */

interface ExifFacts {
  make?: string;
  model?: string;
  software?: string;
  creatorTool?: string;
  dateTime?: string;
}

const EXIF_TAGS: Record<number, keyof ExifFacts> = {
  0x010f: 'make',
  0x0110: 'model',
  0x0131: 'software',
  0x0132: 'dateTime',
  0x013b: 'creatorTool',
};

function cleanAscii(raw: string): string | undefined {
  const cleaned = raw.replace(/[^\x20-\x7e]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;
  return cleaned.length > 120 ? `${cleaned.slice(0, 119)}…` : cleaned;
}

function readAscii(bytes: Uint8Array, start: number, count: number): string {
  const limit = Math.min(bytes.length, start + count);
  let out = '';
  for (let index = start; index < limit; index += 1) {
    const code = u8(bytes, index);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return cleanAscii(out) ?? '';
}

/**
 * Parse the TIFF/IFD block that both JPEG APP1 and PNG eXIf use. Every offset
 * is bounds-checked because image files are untrusted input.
 */
function parseTiff(bytes: Uint8Array, start: number, length: number): ExifFacts {
  const facts: ExifFacts = {};
  if (start + 8 > bytes.length || length < 8) return facts;

  const little = matches(bytes, start, 'II');
  const big = matches(bytes, start, 'MM');
  if (!little && !big) return facts;

  const read16 = (offset: number) => (little ? le16(bytes, offset) : be16(bytes, offset));
  const read32 = (offset: number) =>
    little
      ? u8(bytes, offset) | (u8(bytes, offset + 1) << 8) | (u8(bytes, offset + 2) << 16) | (u8(bytes, offset + 3) << 24)
      : be32(bytes, offset);

  const end = start + length;
  if (read16(start + 2) !== 42) return facts;

  const ifdOffset = read32(start + 4);
  const ifd = start + ifdOffset;
  if (ifd + 2 > end || ifd + 2 > bytes.length) return facts;

  const entryCount = read16(ifd);
  const MAX_ENTRIES = 256;
  for (let index = 0; index < Math.min(entryCount, MAX_ENTRIES); index += 1) {
    const entry = ifd + 2 + index * 12;
    if (entry + 12 > end || entry + 12 > bytes.length) break;

    const tag = read16(entry);
    const key = EXIF_TAGS[tag];
    if (!key) continue;

    const type = read16(entry + 2);
    const count = read32(entry + 4);
    if (type !== 2 || count === 0 || count > 512) continue;

    const valueStart = count <= 4 ? entry + 8 : start + read32(entry + 8);
    if (valueStart < start || valueStart >= end || valueStart >= bytes.length) continue;

    const value = readAscii(bytes, valueStart, Math.min(count, end - valueStart));
    if (value) facts[key] = value;
  }

  return facts;
}

const XMP_CREATOR = /xmp:CreatorTool\s*=\s*["']([^"']{1,80})["']/i;
const XMP_CREATOR_ELEMENT = /<xmp:CreatorTool>([^<]{1,80})<\/xmp:CreatorTool>/i;

function extractCreatorTool(text: string): string | undefined {
  const attribute = XMP_CREATOR.exec(text);
  if (attribute?.[1]) return cleanAscii(attribute[1]);
  const element = XMP_CREATOR_ELEMENT.exec(text);
  if (element?.[1]) return cleanAscii(element[1]);
  return undefined;
}

/* ------------------------------------------------------------------------- */
/* Structure walkers                                                         */
/* ------------------------------------------------------------------------- */

interface StructureFacts {
  dimensions?: { width: number; height: number };
  exif: ExifFacts;
  /** Raw latin1 head of the file, used for marker/keyword scans. */
  text: string;
  hasXmp: boolean;
  hasC2pa: boolean;
  hasExif: boolean;
  pngTextChunks: string[];
}

const SOF_MARKERS = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
const AI_TEXT_CHUNKS = new Set(['tEXt', 'iTXt', 'zTXt']);

function walkJpeg(bytes: Uint8Array, facts: StructureFacts): void {
  let index = 2;
  let guard = 0;

  while (index + 3 < bytes.length && guard < 4096) {
    guard += 1;
    if (u8(bytes, index) !== 0xff) {
      index += 1;
      continue;
    }

    const marker = u8(bytes, index + 1);
    if (marker === 0xff) {
      index += 1;
      continue;
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      index += 2;
      continue;
    }
    if (marker === 0xda || marker === 0xd9) break;

    const segmentLength = be16(bytes, index + 2);
    if (segmentLength < 2) break;

    const dataStart = index + 4;
    const dataEnd = index + 2 + segmentLength;
    if (dataEnd > bytes.length) break;

    if (marker === 0xe1) {
      if (matches(bytes, dataStart, 'Exif') && u8(bytes, dataStart + 4) === 0) {
        facts.hasExif = true;
        const parsed = parseTiff(bytes, dataStart + 6, segmentLength - 8);
        facts.exif = { ...facts.exif, ...parsed };
      } else if (matches(bytes, dataStart, 'http://ns.adobe.com/xap/1.0/')) {
        facts.hasXmp = true;
        facts.exif.creatorTool = facts.exif.creatorTool ?? extractCreatorTool(latin1(bytes, dataStart, dataEnd));
      }
    }

    if (SOF_MARKERS.has(marker) && facts.dimensions === undefined) {
      const height = be16(bytes, dataStart + 1);
      const width = be16(bytes, dataStart + 3);
      if (width > 0 && height > 0) facts.dimensions = { width, height };
    }

    index = dataEnd;
  }
}

function walkPng(bytes: Uint8Array, facts: StructureFacts): void {
  let index = 8;
  let guard = 0;

  while (index + 8 <= bytes.length && guard < 4096) {
    guard += 1;
    const length = be32(bytes, index);
    const type = String.fromCharCode(u8(bytes, index + 4), u8(bytes, index + 5), u8(bytes, index + 6), u8(bytes, index + 7));
    const dataStart = index + 8;
    if (length < 0 || dataStart + length > bytes.length) break;

    if (type === 'IHDR' && facts.dimensions === undefined) {
      const width = be32(bytes, dataStart);
      const height = be32(bytes, dataStart + 4);
      if (width > 0 && height > 0) facts.dimensions = { width, height };
    }

    if (AI_TEXT_CHUNKS.has(type)) facts.pngTextChunks.push(type);

    if (type === 'eXIf') {
      facts.hasExif = true;
      facts.exif = { ...facts.exif, ...parseTiff(bytes, dataStart, length) };
    }

    if (type === 'caBX') facts.hasC2pa = true;
    if (type === 'iTXt') {
      const chunk = latin1(bytes, dataStart, dataStart + length);
      if (chunk.includes('c2pa')) facts.hasC2pa = true;
    }
    if (type === 'IEND') break;

    index = dataStart + length + 4;
  }
}

function walkWebp(bytes: Uint8Array, facts: StructureFacts): void {
  let index = 12;
  let guard = 0;

  while (index + 8 <= bytes.length && guard < 256) {
    guard += 1;
    const type = String.fromCharCode(u8(bytes, index), u8(bytes, index + 1), u8(bytes, index + 2), u8(bytes, index + 3));
    const length = u8(bytes, index + 4) | (u8(bytes, index + 5) << 8) | (u8(bytes, index + 6) << 16) | (u8(bytes, index + 7) << 24);
    const dataStart = index + 8;

    if (type === 'VP8X' && length >= 10) {
      const width = le24(bytes, dataStart + 4) + 1;
      const height = le24(bytes, dataStart + 7) + 1;
      facts.dimensions = { width, height };
    }

    index = dataStart + length + (length % 2);
  }
}

function walkGif(bytes: Uint8Array, facts: StructureFacts): void {
  const width = le16(bytes, 6);
  const height = le16(bytes, 8);
  if (width > 0 && height > 0) facts.dimensions = { width, height };
}

function latin1(bytes: Uint8Array, start = 0, end = bytes.length): string {
  const from = Math.max(0, Math.min(start, bytes.length));
  const to = Math.max(from, Math.min(end, bytes.length));
  let out = '';
  const CHUNK = 4096;
  for (let index = from; index < to; index += CHUNK) {
    const slice = bytes.subarray(index, Math.min(to, index + CHUNK));
    out += String.fromCharCode(...slice);
  }
  return out;
}

/* ------------------------------------------------------------------------- */
/* Fingerprints                                                              */
/* ------------------------------------------------------------------------- */

interface GeneratorFingerprint {
  id: string;
  label: string;
  needles: string[];
}

const GENERATORS: GeneratorFingerprint[] = [
  { id: 'midjourney', label: 'Midjourney', needles: ['midjourney'] },
  { id: 'dall-e', label: 'DALL·E / OpenAI image tools', needles: ['dall-e', 'dall·e', 'dall e 3'] },
  { id: 'stable-diffusion', label: 'Stable Diffusion', needles: ['stable diffusion', 'stablediffusion', 'stable-diffusion'] },
  { id: 'automatic1111', label: 'Stable Diffusion WebUI', needles: ['automatic1111', 'a1111'] },
  { id: 'comfyui', label: 'ComfyUI', needles: ['comfyui'] },
  { id: 'novelai', label: 'NovelAI', needles: ['novelai'] },
  { id: 'invokeai', label: 'InvokeAI', needles: ['invokeai'] },
  { id: 'firefly', label: 'Adobe Firefly', needles: ['adobe firefly'] },
  { id: 'leonardo', label: 'Leonardo.Ai', needles: ['leonardo.ai', 'leonardo ai'] },
  { id: 'ideogram', label: 'Ideogram', needles: ['ideogram'] },
  { id: 'flux', label: 'FLUX', needles: ['black forest labs', 'flux.1'] },
  { id: 'bing', label: 'Bing Image Creator', needles: ['bing image creator'] },
  { id: 'imagen', label: 'Google Imagen', needles: ['imagen 3', 'imagen3'] },
];

const EDITOR_NEEDLES: Array<{ label: string; needles: string[] }> = [
  { label: 'Adobe Photoshop', needles: ['adobe photoshop', 'photoshop'] },
  { label: 'Adobe Lightroom', needles: ['lightroom'] },
  { label: 'GIMP', needles: ['gimp'] },
  { label: 'Snapseed', needles: ['snapseed'] },
  { label: 'Picsart', needles: ['picsart'] },
  { label: 'Canva', needles: ['canva'] },
  { label: 'Pixelmator', needles: ['pixelmator'] },
  { label: 'Affinity Photo', needles: ['affinity photo'] },
  { label: 'Capture One', needles: ['capture one'] },
  { label: 'VSCO', needles: ['vsco'] },
];

const AI_PRESET_SIZES = new Set([
  '512x512', '768x768', '1024x1024', '1024x1536', '1536x1024', '1024x1792', '1792x1024',
  '1456x816', '816x1456', '1344x768', '768x1344', '896x1152', '1152x896', '832x1216',
  '1216x832', '1440x1440', '1472x1472', '1536x1536', '2048x2048',
]);

const SCREENSHOT_SIZES = new Set([
  // Phones
  '750x1334', '828x1792', '1080x1920', '1080x2340', '1080x2400', '1125x2436', '1170x2532',
  '1179x2556', '1242x2688', '1284x2778', '1290x2796', '1440x2560', '1440x3120',
  // Tablets and desktops
  '1620x2160', '1668x2388', '2048x2732', '1366x768', '1440x900', '1512x982', '1920x1080',
  '2560x1440', '2880x1800', '3024x1964', '3456x2234',
]);

function findNeedle(haystack: string, needles: string[]): string | null {
  for (const needle of needles) {
    if (haystack.includes(needle)) return needle;
  }
  return null;
}

function sizeKey(width: number, height: number): string {
  return `${width}x${height}`;
}

/* ------------------------------------------------------------------------- */
/* Public API                                                                */
/* ------------------------------------------------------------------------- */

function evidenceFor(text: string, needle: string): string {
  const index = text.indexOf(needle);
  if (index < 0) return needle;
  const from = Math.max(0, index - 18);
  const to = Math.min(text.length, index + needle.length + 18);
  const snippet = text.slice(from, to).replace(/\s+/g, ' ').trim();
  return snippet.length > 96 ? `${snippet.slice(0, 95)}…` : snippet;
}

export function inspectImage(bytes: Uint8Array, mime = ''): ImageProvenance {
  const format = detectImageFormat(bytes);
  const facts: StructureFacts = {
    exif: {},
    text: '',
    hasXmp: false,
    hasC2pa: false,
    hasExif: false,
    pngTextChunks: [],
  };

  if (format === 'jpeg') walkJpeg(bytes, facts);
  if (format === 'png') walkPng(bytes, facts);
  if (format === 'webp') walkWebp(bytes, facts);
  if (format === 'gif') walkGif(bytes, facts);

  // Metadata is small, but a keyword may also hide in a comment or XMP packet.
  // Scanning the whole file keeps the check honest without uploading anything.
  const haystack = latin1(bytes, 0, Math.min(bytes.length, 4 * 1024 * 1024)).toLowerCase();
  if (haystack.includes('c2pa') || haystack.includes('jumbf')) facts.hasC2pa = true;
  if (haystack.includes('xmpmeta')) facts.hasXmp = true;

  const signals: ProvenanceSignal[] = [];
  const limitations: string[] = [];

  const generator = GENERATORS.find((candidate) => findNeedle(haystack, candidate.needles) !== null);
  const editor = EDITOR_NEEDLES.find((candidate) => findNeedle(haystack, candidate.needles) !== null);
  const software = facts.exif.software ?? facts.exif.creatorTool;
  const camera =
    facts.exif.make || facts.exif.model
      ? [facts.exif.make, facts.exif.model].filter(Boolean).join(' ')
      : undefined;

  const trainedMedia = haystack.includes('trainedalgorithmicmedia');
  const algorithmicSource =
    trainedMedia ||
    haystack.includes('compositewithtrainedalgorithmicmedia') ||
    haystack.includes('syntheticmedia') ||
    (haystack.includes('digitalsourcetype') && haystack.includes('algorithmic'));

  if (trainedMedia) {
    signals.push({
      id: 'c2pa-trained-media',
      severity: 'high',
      title: 'Signed as AI-generated media',
      evidence: 'C2PA / IPTC Digital Source Type: trainedAlgorithmicMedia',
      explanation:
        'The file carries a provenance claim that says it was produced by a trained algorithmic model. This is a statement made by the file, not our guess.',
    });
  } else if (algorithmicSource) {
    signals.push({
      id: 'digital-source-type',
      severity: 'medium',
      title: 'Provenance metadata mentions generated media',
      evidence: 'DigitalSourceType found in metadata',
      explanation:
        'An IPTC/C2PA field references synthetic or algorithmic media. The exact source type was not readable, so treat this as a lead rather than a signed claim.',
    });
  }

  if (generator) {
    signals.push({
      id: `generator-${generator.id}`,
      severity: 'high',
      title: `Generator signature: ${generator.label}`,
      evidence: evidenceFor(haystack, findNeedle(haystack, generator.needles) ?? generator.id),
      explanation:
        'The file contains a tool signature that image generators write into metadata. Screenshots and re-saves usually drop it, so its presence is strong evidence of origin.',
    });
  }

  if (facts.hasC2pa && !trainedMedia) {
    signals.push({
      id: 'c2pa-manifest',
      severity: 'info',
      title: 'C2PA content credential present',
      evidence: 'JUMBF/C2PA manifest marker',
      explanation:
        'This file carries a Content Credentials manifest. It can describe edits and origin, but the claim itself still depends on the signer, which this browser-only check cannot verify.',
    });
  }

  if (camera) {
    signals.push({
      id: 'camera-exif',
      severity: 'info',
      title: 'Camera metadata present',
      evidence: camera,
      explanation:
        'EXIF records a capture device. That is consistent with a photo straight from a camera or phone — but EXIF can be copied or forged.',
    });
  }

  if (facts.exif.software || facts.exif.creatorTool) {
    const softwareLabel = facts.exif.software ?? facts.exif.creatorTool ?? '';
    signals.push({
      id: 'software-tag',
      severity: editor ? 'medium' : 'info',
      title: editor ? `Edited with ${editor.label}` : 'Software tag present',
      evidence: softwareLabel,
      explanation: editor
        ? 'An editing tool wrote this file. Editing is normal, but it means the image is not a straight capture and should not be treated as unaltered evidence.'
        : 'The file names the software that wrote it. Useful for provenance, not proof either way.',
    });
  }

  const dimensions = facts.dimensions;
  const size = dimensions ? sizeKey(dimensions.width, dimensions.height) : '';
  const hasCameraMetadata = Boolean(camera);

  if (!generator && !hasCameraMetadata && !facts.hasExif && dimensions && AI_PRESET_SIZES.has(size)) {
    signals.push({
      id: 'generator-size',
      severity: 'low',
      title: 'Output size matches a common generator preset',
      evidence: `${size} with no camera metadata`,
      explanation:
        'Text-to-image models commonly emit these exact dimensions. On its own this is a weak hint — plenty of crops and exports land on the same size.',
    });
  }

  if (!hasCameraMetadata && dimensions && SCREENSHOT_SIZES.has(size)) {
    signals.push({
      id: 'screenshot-size',
      severity: 'info',
      title: 'Dimensions match a screen capture',
      evidence: size,
      explanation:
        'The image is sized like a phone, tablet or desktop screen. Screenshots carry no camera provenance, so the useful evidence is the content — paste the message text for a risk score.',
    });
  }

  if (!facts.hasExif && !facts.hasXmp && !generator && !facts.hasC2pa) {
    signals.push({
      id: 'stripped-metadata',
      severity: 'low',
      title: 'No provenance metadata found',
      evidence: `${format.toUpperCase()} file, ${dimensions ? size : 'unknown size'}`,
      explanation:
        'Camera, software and provenance tags are absent. Social platforms strip metadata on upload, so this is common for ordinary photos too. Absence is not evidence of fakery.',
    });
  }

  limitations.push(
    'Read entirely in your browser. The image is never uploaded, and no model sees it.'
  );
  limitations.push(
    'Metadata can be stripped or forged. A clean result is not proof of authenticity, and a match is not proof of intent.'
  );
  limitations.push(
    'This checks origin, not content. Paste the message text for a scam risk score.'
  );

  const ordered = [...signals].sort((a, b) => severityRank(b.severity) - severityRank(a.severity));

  const kind: ProvenanceKind = trainedMedia || generator
    ? 'ai-generated'
    : editor
      ? 'edited'
      : hasCameraMetadata
        ? 'camera'
        : dimensions && SCREENSHOT_SIZES.has(size)
          ? 'screenshot'
          : !facts.hasExif && dimensions && AI_PRESET_SIZES.has(size)
            ? 'ai-generated'
            : 'unknown';

  const confidence: ProvenanceConfidence =
    trainedMedia || generator ? 'high' : editor || hasCameraMetadata ? 'medium' : 'low';

  const { headline, summary } = describe(kind, confidence, generator?.label, camera, dimensions);

  return {
    kind,
    confidence,
    headline,
    summary,
    format,
    mime: mime || MIME_BY_FORMAT[format],
    bytes: bytes.length,
    dimensions,
    generator: generator?.label,
    camera,
    software: software || undefined,
    signals: ordered,
    limitations,
  };
}

function severityRank(severity: ProvenanceSeverity): number {
  if (severity === 'high') return 3;
  if (severity === 'medium') return 2;
  if (severity === 'low') return 1;
  return 0;
}

function describe(
  kind: ProvenanceKind,
  confidence: ProvenanceConfidence,
  generator: string | undefined,
  camera: string | undefined,
  dimensions: { width: number; height: number } | undefined
): { headline: string; summary: string } {
  const size = dimensions ? `${dimensions.width}×${dimensions.height}` : 'unknown size';

  if (kind === 'ai-generated') {
    return {
      headline: generator ? `Looks AI-generated — ${generator} metadata` : 'Looks AI-generated',
      summary: generator
        ? `This ${size} file still carries a ${generator} signature. That is a direct provenance claim, not a pixel-level guess. Treat the scene as constructed until the source is verified elsewhere.`
        : `This ${size} file has an output size typical of image generators and no camera metadata. It might be synthetic, but this is a weak signal on its own — verify the source before trusting it.`,
    };
  }

  if (kind === 'edited') {
    return {
      headline: 'Edited copy — metadata names an editor',
      summary: `This ${size} file was written by an image editor${camera ? ` and also carries camera metadata (${camera})` : ''}. Editing is not wrongdoing, but the file is not an untouched capture.`,
    };
  }

  if (kind === 'camera') {
    return {
      headline: 'Camera original — capture device recorded',
      summary: `This ${size} file records a camera or phone${camera ? ` (${camera})` : ''}. That supports an original capture, though EXIF can be copied or forged.`,
    };
  }

  if (kind === 'screenshot') {
    return {
      headline: 'Screenshot — no camera provenance',
      summary: `This ${size} file is sized like a screen capture and carries no capture device. Screenshots are how most scam messages reach a checker — copy the message text into the text tab for a scam risk score.`,
    };
  }

  return {
    headline: confidence === 'low' ? 'Origin unclear — metadata is thin' : 'Origin unclear',
    summary: `This ${size} file does not state where it came from. It may have been stripped by a social platform or exported without metadata. Absence of provenance is not evidence of fakery.`,
  };
}

/** Human summary for the UI: `2.4 MB · PNG · 1170×2532`. */
export function describeImage(provenance: ImageProvenance): string {
  const parts: string[] = [formatBytes(provenance.bytes), provenance.format.toUpperCase()];
  if (provenance.dimensions) {
    parts.push(`${provenance.dimensions.width}×${provenance.dimensions.height}`);
  }
  return parts.join(' · ');
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Validation used by both the picker and the drop handler. */
export function validateImageFile(file: { name: string; size: number; type: string }): string | null {
  if (file.size === 0) return 'That file is empty.';
  if (file.size > MAX_IMAGE_BYTES) {
    return `That image is ${formatBytes(file.size)}. The browser-only check is limited to ${formatBytes(MAX_IMAGE_BYTES)}.`;
  }
  if (file.type && !ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return 'Use a JPEG, PNG, WebP or GIF image.';
  }
  return null;
}
