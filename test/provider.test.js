const assert = require('node:assert/strict');
const Module = require('node:module');
const test = require('node:test');

class MockLanguageModelTextPart {
  constructor(value) {
    this.value = value;
  }
}

class MockLanguageModelToolCallPart {
  constructor(callId, name, input) {
    this.callId = callId;
    this.name = name;
    this.input = input;
  }
}

class MockLanguageModelToolResultPart {
  constructor(callId, content) {
    this.callId = callId;
    this.content = content;
  }
}

const mockVscode = {
  LanguageModelChatMessageRole: { Assistant: 2 },
  LanguageModelChatToolMode: { Required: 2 },
  LanguageModelTextPart: MockLanguageModelTextPart,
  LanguageModelToolCallPart: MockLanguageModelToolCallPart,
  LanguageModelToolResultPart: MockLanguageModelToolResultPart,
  workspace: {
    getConfiguration: () => ({ get: (_key, fallback) => fallback })
  }
};

const originalModuleLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === 'vscode') {
    return mockVscode;
  }
  return originalModuleLoad.call(this, request, parent, isMain);
};
const { SakanaChatModelProvider } = require('../out/provider.js');
Module._load = originalModuleLoad;

const cancellationToken = { onCancellationRequested: () => ({ dispose() {} }) };
const inputMessages = [{
  role: 1,
  content: [new MockLanguageModelTextPart('hello')]
}];

function makeProvider() {
  return new SakanaChatModelProvider({
    readApiKey: async () => 'local-test-key',
    onAuthError() {},
    onUsage() {}
  });
}

test('sends the official model ID and reasoning_effort for all six Fugu rows', async () => {
  const provider = makeProvider();
  const models = provider.provideLanguageModelChatInformation({}, cancellationToken);
  const fuguModels = models.filter(({ id }) => id.startsWith('fugu'));
  assert.deepEqual(fuguModels.map(({ name, maxInputTokens, maxOutputTokens }) => [name, maxInputTokens, maxOutputTokens]), [
    ['Fugu · High', 991_808, 8_192],
    ['Fugu · XHigh', 991_808, 8_192],
    ['Fugu Ultra · High', 991_808, 8_192],
    ['Fugu Ultra · XHigh', 991_808, 8_192],
    ['Fugu Max · High', 991_808, 8_192],
    ['Fugu Max · XHigh', 991_808, 8_192]
  ]);
  const requests = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    requests.push(JSON.parse(init.body));
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'ok' } }] }) };
  };

  try {
    for (const model of fuguModels) {
      await provider.provideLanguageModelChatResponse(model, inputMessages, {}, { report() {} }, cancellationToken);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.deepEqual(requests.map(({ model, reasoning_effort }) => [model, reasoning_effort]), [
    ['fugu', 'high'],
    ['fugu', 'xhigh'],
    ['fugu-ultra', 'high'],
    ['fugu-ultra', 'xhigh'],
    ['fugu-max', 'high'],
    ['fugu-max', 'xhigh']
  ]);
});

test('keeps Namazu routing unchanged and preserves function tool requests and responses', async () => {
  const provider = makeProvider();
  const models = provider.provideLanguageModelChatInformation({}, cancellationToken);
  const requests = [];
  const reported = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    requests.push(JSON.parse(init.body));
    return {
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            tool_calls: [{
              id: 'call-1',
              type: 'function',
              function: { name: 'read_file', arguments: '{"path":"README.md"}' }
            }]
          }
        }]
      })
    };
  };

  try {
    await provider.provideLanguageModelChatResponse(
      models.find(({ id }) => id === 'fugu'),
      inputMessages,
      {
        tools: [{ name: 'read_file', description: 'Read a file', inputSchema: { type: 'object' } }],
        toolMode: 1
      },
      { report: (part) => reported.push(part) },
      cancellationToken
    );

    await provider.provideLanguageModelChatResponse(
      models.find(({ id }) => id === 'sakana-namazu'),
      inputMessages,
      {},
      { report: (part) => reported.push(part) },
      cancellationToken
    );
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(requests[0].model, 'fugu');
  assert.equal(requests[0].reasoning_effort, 'high');
  assert.equal(requests[0].tools[0].function.name, 'read_file');
  assert.equal(requests[0].tool_choice, 'auto');
  assert.equal(reported[0].callId, 'call-1');
  assert.deepEqual(reported[0].input, { path: 'README.md' });
  assert.equal(requests[1].model, 'sakana-namazu');
  assert.equal(Object.hasOwn(requests[1], 'reasoning_effort'), false);
});
