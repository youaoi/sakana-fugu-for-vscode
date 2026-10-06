export type ReasoningEffort = 'high' | 'xhigh';

export interface FuguModelMetadata {
  id: string;
  apiModelId: string;
  name: string;
  reasoningEffort: ReasoningEffort;
}

export const FUGU_CONTEXT_TOKENS = 1_000_000;
export const FUGU_MAX_OUTPUT_TOKENS = 8_192;
export const FUGU_MAX_INPUT_TOKENS = FUGU_CONTEXT_TOKENS - FUGU_MAX_OUTPUT_TOKENS;

export const FUGU_MODEL_VARIANTS: readonly FuguModelMetadata[] = [
  { id: 'fugu', name: 'Fugu · High', apiModelId: 'fugu', reasoningEffort: 'high' },
  { id: 'fugu-xhigh', name: 'Fugu · XHigh', apiModelId: 'fugu', reasoningEffort: 'xhigh' },
  { id: 'fugu-ultra', name: 'Fugu Ultra · High', apiModelId: 'fugu-ultra', reasoningEffort: 'high' },
  { id: 'fugu-ultra-xhigh', name: 'Fugu Ultra · XHigh', apiModelId: 'fugu-ultra', reasoningEffort: 'xhigh' },
  { id: 'fugu-max', name: 'Fugu Max · High', apiModelId: 'fugu-max', reasoningEffort: 'high' },
  { id: 'fugu-max-xhigh', name: 'Fugu Max · XHigh', apiModelId: 'fugu-max', reasoningEffort: 'xhigh' }
];

export function normalizeReasoningEffort(value: unknown): ReasoningEffort {
  return value === 'xhigh' ? 'xhigh' : 'high';
}

export function getFuguModelRequestOptions(modelId: string): { apiModelId: string; reasoningEffort: ReasoningEffort } | undefined {
  const model = FUGU_MODEL_VARIANTS.find((variant) => variant.id === modelId);
  if (!model) {
    return undefined;
  }

  return {
    apiModelId: model.apiModelId,
    reasoningEffort: normalizeReasoningEffort(model.reasoningEffort)
  };
}

/** Estimates tokens conservatively: non-ASCII code points count individually; ASCII uses four characters per token. */
export function estimateTokenCount(text: string): number {
  let asciiCodePoints = 0;
  let nonAsciiCodePoints = 0;

  for (const character of text) {
    if (character.codePointAt(0)! <= 0x7f) {
      asciiCodePoints++;
    } else {
      nonAsciiCodePoints++;
    }
  }

  return Math.max(1, Math.ceil(asciiCodePoints / 4) + nonAsciiCodePoints);
}
