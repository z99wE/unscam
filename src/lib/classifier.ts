import rawModel from '../model/scam-model.json';
import { featuresOf, hashFeatures } from './modelFeatures';

/**
 * The committed artifact produced by `npm run train`. It is a small linear
 * model over hashed n-grams — the distilled "student" of an offline teacher.
 * Shipping it means every scan is scored locally/at the edge: no network hop,
 * no per-request cost, no vendor dependency at runtime.
 */
export interface DistilledModelFile {
  schema: 'unscam.distilled-linear.v1';
  version: string;
  algorithm: string;
  dimensions: number;
  scale: number;
  bias: number;
  threshold: number;
  weights: number[];
  corpus: { sha256: string; examples: number; scam: number; legitimate: number };
  holdout: {
    examples: number;
    accuracy: number;
    precision: number;
    recall: number;
    f1: number;
    truePositive: number;
    trueNegative: number;
    falsePositive: number;
    falseNegative: number;
  };
  licence: string;
  seed: number;
  epochs: number;
  learningRate: number;
  regularisation: number;
  modelSha256: string;
}

export const DISTILLED_MODEL = rawModel as unknown as DistilledModelFile;

export type ModelConfidence = 'low' | 'medium' | 'high';

export interface ModelPrediction {
  /** 0–1 probability that the text is a scam, according to the distilled model. */
  scamProbability: number;
  /** Same value on the 0–100 scale used by the UI. */
  modelScore: number;
  confidence: ModelConfidence;
  modelVersion: string;
}

const MAX_CLASSIFIER_CHARS = 8000;

function sigmoid(value: number): number {
  return 1 / (1 + Math.exp(-value));
}

/**
 * Score text with the distilled model. Deterministic, allocation-light and
 * safe for arbitrary input: unknown tokens simply land in hashed buckets.
 */
export function classifyText(text: string): ModelPrediction {
  const model = DISTILLED_MODEL;
  const hashed = hashFeatures(featuresOf(text.slice(0, MAX_CLASSIFIER_CHARS)), model.dimensions);

  let weightSum = model.bias;
  for (const [bucket, value] of hashed) {
    const weight = (model.weights[bucket] ?? 0) / model.scale;
    weightSum += weight * value;
  }

  const probability = Number.isFinite(weightSum) ? sigmoid(weightSum) : model.threshold;
  const distance = Math.abs(probability - model.threshold);

  return {
    scamProbability: probability,
    modelScore: Math.round(probability * 100),
    confidence: distance >= 0.35 ? 'high' : distance >= 0.18 ? 'medium' : 'low',
    modelVersion: model.version,
  };
}

/** Compact, serialisable metadata for the health endpoint and UI chips. */
export const MODEL_INFO = {
  version: DISTILLED_MODEL.version,
  schema: DISTILLED_MODEL.schema,
  dimensions: DISTILLED_MODEL.dimensions,
  parameters: DISTILLED_MODEL.weights.length,
  examples: DISTILLED_MODEL.corpus.examples,
  holdoutAccuracy: DISTILLED_MODEL.holdout.accuracy,
  holdoutF1: DISTILLED_MODEL.holdout.f1,
  licence: DISTILLED_MODEL.licence,
  sha256: DISTILLED_MODEL.modelSha256,
} as const;
