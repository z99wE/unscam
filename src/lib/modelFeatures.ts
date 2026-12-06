/**
 * Feature pipeline shared by the offline trainer (`scripts/train-model.mjs`)
 * and the runtime classifier. Keeping one implementation is what stops the
 * shipped weights from silently diverging from the code that scores them.
 *
 * Pure functions only: runs identically in Node, the browser and a Worker.
 */

export const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '8': 'b',
};

/** Case-fold, de-accent and undo the cheapest obfuscation tricks. */
export function normalizeText(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/[0-9]/g, (digit) => LEET_MAP[digit] ?? digit);
}

/**
 * Hashed n-gram features. Unigrams carry most of the signal; bigrams capture
 * phrases like "gift card" and "seed phrase" without a dictionary.
 */
export function featuresOf(text: string, useCharGrams = false): string[] {
  const tokens = normalizeText(text).match(/[a-z]+/g) ?? [];
  const features: string[] = [];

  for (const token of tokens) {
    features.push(`w:${token}`);
    if (token.length >= 8) features.push(`s:${token.slice(0, 5)}`);
    if (useCharGrams && token.length >= 5) {
      for (let index = 0; index + 3 < token.length; index += 1) {
        features.push(`c:${token.slice(index, index + 4)}`);
      }
    }
  }

  for (let index = 0; index + 1 < tokens.length; index += 1) {
    features.push(`b:${tokens[index]}_${tokens[index + 1]}`);
  }

  return features;
}

/** 32-bit FNV-1a. Stable across engines and signed so collisions cancel out. */
export function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Map features into `dimensions` signed buckets. A second hash decides the
 * sign, so two features landing in the same bucket are as likely to cancel as
 * to reinforce.
 */
export function hashFeatures(features: string[], dimensions: number): Array<[number, number]> {
  const buckets = new Map<number, number>();
  for (const feature of features) {
    const hash = fnv1a(feature);
    const bucket = hash % dimensions;
    const sign = (fnv1a(`#${feature}`) & 1) === 0 ? 1 : -1;
    buckets.set(bucket, (buckets.get(bucket) ?? 0) + sign);
  }
  return [...buckets.entries()];
}
