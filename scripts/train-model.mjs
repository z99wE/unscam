#!/usr/bin/env node
/**
 * Offline trainer for unScam's distilled edge classifier.
 *
 * This is the "teacher, not dependency" step: run it once (optionally with
 * Adaption-generated labels for new rows), commit the resulting JSON, and the
 * product scores every message locally/at the edge with zero API calls.
 *
 * Deliberately dependency-free so the whole thing runs on plain Node and is
 * reproducible byte-for-byte: no timestamps, seeded shuffles, integer hashing.
 *
 *   node scripts/train-model.mjs
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { featuresOf, fnv1a, hashFeatures } from '../src/lib/modelFeatures.ts';

const DIMS = Number(process.env.UNSCAM_DIMS ?? 4096);
const SCALE = Number(process.env.UNSCAM_SCALE ?? 64);
const EPOCHS = Number(process.env.UNSCAM_EPOCHS ?? 140);
const LEARNING_RATE = Number(process.env.UNSCAM_LR ?? 0.2);
const USE_CHAR_GRAMS = process.env.UNSCAM_CHARGRAMS === '1';
const L2 = 1e-4;
const SEED = 0x5ca3f00d;
const HASH_ALGORITHM = 'sha256';

const ROOT = resolve(import.meta.dirname, '..');
const CORPUS_PATH = resolve(ROOT, 'training/corpus.jsonl');
const MODEL_PATH = resolve(ROOT, 'src/model/scam-model.json');
const PUBLIC_MODEL_PATH = resolve(ROOT, 'public/model/scam-model.json');

/* ------------------------------------------------------------------ */
/* Deterministic helpers                                              */
/* ------------------------------------------------------------------ */

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Split is a pure function of the text, so it never drifts between runs. */
function splitOf(text) {
  return fnv1a(text) % 5 === 0 ? 'holdout' : 'train';
}

/* ------------------------------------------------------------------ */
/* Model                                                               */
/* ------------------------------------------------------------------ */

function predict(weights, bias, hashed) {
  let z = bias;
  for (const [bucket, value] of hashed) z += weights[bucket] * value;
  return 1 / (1 + Math.exp(-z));
}

function train(rows, options = {}) {
  const weights = new Float64Array(DIMS);
  let bias = 0;
  const random = mulberry32(SEED);
  const learningRate = options.learningRate ?? LEARNING_RATE;

  for (let epoch = 0; epoch < EPOCHS; epoch += 1) {
    const order = rows.map((_, index) => index);
    for (let index = order.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [order[index], order[swap]] = [order[swap], order[index]];
    }

    const rate = learningRate / (1 + epoch * 0.03);
    for (const rowIndex of order) {
      const row = rows[rowIndex];
      const probability = predict(weights, bias, row.hashed);
      const gradient = probability - row.label;
      bias -= rate * gradient;
      for (const [bucket, value] of row.hashed) {
        weights[bucket] -= rate * (gradient * value + L2 * weights[bucket]);
      }
    }
  }

  return { weights, bias };
}

function quantize(model) {
  const weights = Array.from(model.weights, (weight) =>
    Math.max(-127, Math.min(127, Math.round(weight * SCALE)))
  );
  return { weights, bias: model.bias };
}

function metricsFor(rows, model) {
  let truePositive = 0;
  let trueNegative = 0;
  let falsePositive = 0;
  let falseNegative = 0;
  const mistakes = [];

  for (const row of rows) {
    const probability = predict(model.weights, model.bias, row.hashed);
    const guess = probability >= 0.5 ? 1 : 0;
    if (guess === 1 && row.label === 1) truePositive += 1;
    else if (guess === 0 && row.label === 0) trueNegative += 1;
    else if (guess === 1) falsePositive += 1;
    else falseNegative += 1;

    if (guess !== row.label && mistakes.length < 6) {
      mistakes.push({ label: row.label, probability: Number(probability.toFixed(3)), text: row.text });
    }
  }

  const total = rows.length;
  const precision = truePositive + falsePositive === 0 ? 0 : truePositive / (truePositive + falsePositive);
  const recall = truePositive + falseNegative === 0 ? 0 : truePositive / (truePositive + falseNegative);

  return {
    examples: total,
    accuracy: Number(((truePositive + trueNegative) / total).toFixed(4)),
    precision: Number(precision.toFixed(4)),
    recall: Number(recall.toFixed(4)),
    f1: Number((precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall)).toFixed(4)),
    truePositive,
    trueNegative,
    falsePositive,
    falseNegative,
    mistakes,
  };
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

async function main() {
  const raw = await readFile(CORPUS_PATH, 'utf8');
  const corpusSha = createHash(HASH_ALGORITHM).update(raw).digest('hex');

  const rows = raw
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('//'))
    .map((line, index) => {
      let parsed;
      try {
        parsed = JSON.parse(line);
      } catch {
        throw new Error(`corpus.jsonl line ${index + 1} is not valid JSON`);
      }
      if (typeof parsed.t !== 'string' || (parsed.y !== 0 && parsed.y !== 1)) {
        throw new Error(`corpus.jsonl line ${index + 1} needs { "y": 0|1, "t": "..." }`);
      }
      return { text: parsed.t, label: parsed.y, hashed: hashFeatures(featuresOf(parsed.t, USE_CHAR_GRAMS), DIMS), split: splitOf(parsed.t) };
    });

  const scamCount = rows.filter((row) => row.label === 1).length;
  const legitCount = rows.length - scamCount;
  if (scamCount === 0 || legitCount === 0) throw new Error('corpus needs both classes');

  const trainingRows = rows.filter((row) => row.split === 'train');
  const holdoutRows = rows.filter((row) => row.split === 'holdout');

  const splitModel = quantize(train(trainingRows));
  const holdout = metricsFor(holdoutRows, splitModel);

  // Final shipped model sees every committed example (holdout metrics above
  // remain the honest estimate of generalisation).
  const finalModel = quantize(train(rows));
  const quantized = Array.from(finalModel.weights);

  const payload = {
    schema: 'unscam.distilled-linear.v1',
    version: '1.0.0',
    algorithm: 'signed-hashed-ngram-logistic-regression',
    dimensions: DIMS,
    scale: SCALE,
    bias: Number(finalModel.bias.toFixed(6)),
    threshold: 0.5,
    weights: quantized,
    corpus: { sha256: corpusSha, examples: rows.length, scam: scamCount, legitimate: legitCount },
    holdout: {
      examples: holdout.examples,
      accuracy: holdout.accuracy,
      precision: holdout.precision,
      recall: holdout.recall,
      f1: holdout.f1,
      truePositive: holdout.truePositive,
      trueNegative: holdout.trueNegative,
      falsePositive: holdout.falsePositive,
      falseNegative: holdout.falseNegative,
    },
    licence: 'CC0-1.0',
    seed: SEED,
    epochs: EPOCHS,
    learningRate: LEARNING_RATE,
    regularisation: L2,
  };

  payload.modelSha256 = createHash(HASH_ALGORITHM)
    .update(JSON.stringify({ ...payload, modelSha256: undefined }))
    .digest('hex');

  const finalSerialized = `${JSON.stringify(payload, null, 2)}\n`;

  await mkdir(dirname(MODEL_PATH), { recursive: true });
  await mkdir(dirname(PUBLIC_MODEL_PATH), { recursive: true });
  await writeFile(MODEL_PATH, finalSerialized);
  await writeFile(PUBLIC_MODEL_PATH, finalSerialized);

  const kb = (Buffer.byteLength(finalSerialized) / 1024).toFixed(1);
  console.log(`corpus      ${rows.length} examples (${scamCount} scam / ${legitCount} legitimate)`);
  console.log(`features    ${DIMS} signed buckets`);
  console.log(`holdout     accuracy ${holdout.accuracy} · precision ${holdout.precision} · recall ${holdout.recall} · f1 ${holdout.f1}`);
  console.log(`model       ${kb} KB · sha256 ${payload.modelSha256.slice(0, 16)}…`);
  console.log(`written     ${MODEL_PATH}`);

  if (process.env.UNSCAM_VERBOSE === '1') {
    for (const mistake of holdout.mistakes) {
      console.error(`  label=${mistake.label} p=${mistake.probability} :: ${mistake.text.slice(0, 110)}`);
    }
  }

  if (holdout.accuracy < 0.9) {
    console.error('\nHoldout accuracy below 0.90 — refine the corpus before shipping.');
    for (const mistake of holdout.mistakes) {
      console.error(`  label=${mistake.label} p=${mistake.probability} :: ${mistake.text.slice(0, 110)}`);
    }
    process.exitCode = 1;
  }

}

await main();
