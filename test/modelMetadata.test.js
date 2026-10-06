const assert = require('node:assert/strict');
const test = require('node:test');
const {
  estimateTokenCount,
  FUGU_CONTEXT_TOKENS,
  FUGU_MAX_INPUT_TOKENS,
  FUGU_MAX_OUTPUT_TOKENS,
  FUGU_MODEL_VARIANTS,
  getFuguModelRequestOptions,
  normalizeReasoningEffort
} = require('../out/modelMetadata.js');

test('registers six visible Fugu High and XHigh variants with a 1M context', () => {
  assert.deepEqual(FUGU_MODEL_VARIANTS.map(({ id, name }) => [id, name]), [
    ['fugu', 'Fugu · High'],
    ['fugu-xhigh', 'Fugu · XHigh'],
    ['fugu-ultra', 'Fugu Ultra · High'],
    ['fugu-ultra-xhigh', 'Fugu Ultra · XHigh'],
    ['fugu-max', 'Fugu Max · High'],
    ['fugu-max-xhigh', 'Fugu Max · XHigh']
  ]);
  assert.equal(FUGU_MAX_INPUT_TOKENS + FUGU_MAX_OUTPUT_TOKENS, FUGU_CONTEXT_TOKENS);
  assert.equal(FUGU_CONTEXT_TOKENS, 1_000_000);
  assert.equal(FUGU_MAX_INPUT_TOKENS, 991_808);
  assert.equal(FUGU_MAX_OUTPUT_TOKENS, 8_192);
});

test('maps XHigh picker IDs to official model IDs and defaults unknown effort values to High', () => {
  assert.deepEqual(getFuguModelRequestOptions('fugu-max-xhigh'), {
    apiModelId: 'fugu-max',
    reasoningEffort: 'xhigh'
  });
  assert.deepEqual(getFuguModelRequestOptions('fugu-ultra'), {
    apiModelId: 'fugu-ultra',
    reasoningEffort: 'high'
  });
  assert.equal(getFuguModelRequestOptions('sakana-namazu'), undefined);
  assert.equal(normalizeReasoningEffort(undefined), 'high');
  assert.equal(normalizeReasoningEffort('medium'), 'high');
  assert.equal(normalizeReasoningEffort('xhigh'), 'xhigh');
});

test('estimates ASCII, Japanese, mixed text, emoji, and empty input conservatively', () => {
  assert.equal(estimateTokenCount(''), 1);
  assert.equal(estimateTokenCount('abcdefghijklmnopqrst'), 5);
  assert.equal(estimateTokenCount('日本語です'), 5);
  assert.equal(estimateTokenCount('hello日本語'), 5);
  assert.equal(estimateTokenCount('🧑‍💻'), 3);
});
