import * as vscode from 'vscode';
import {
  estimateTokenCount,
  FUGU_MAX_INPUT_TOKENS,
  FUGU_MAX_OUTPUT_TOKENS,
  FUGU_MODEL_VARIANTS,
  getFuguModelRequestOptions,
  ReasoningEffort
} from './modelMetadata';

interface SakanaUsage {
  totalTokens?: number;
  tokenLimit?: number;
}

interface SakanaProviderOptions {
  readApiKey: () => Promise<string | undefined>;
  /** API Key の認証失敗時に呼び出されるコールバック */
  onAuthError: () => void;
  onUsage: (usage: SakanaUsage) => void;
}

interface OpenAIChatMessage {
  role: 'user' | 'assistant' | 'tool';
  content?: string | null;
  tool_calls?: OpenAIToolCall[];
  tool_call_id?: string;
}

interface OpenAIToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

interface OpenAIToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: object;
  };
}

interface SakanaChatCompletionChoice {
  message?: {
    content?: string | Array<{ type?: string; text?: string }> | null;
    tool_calls?: OpenAIToolCall[];
  };
}

interface SakanaChatCompletionResponse {
  choices?: SakanaChatCompletionChoice[];
  usage?: {
    total_tokens?: number;
    token_limit?: number;
  };
  error?: {
    message?: string;
  };
}

interface SakanaChatCompletionRequest {
  model: string;
  messages: OpenAIChatMessage[];
  stream: false;
  reasoning_effort?: ReasoningEffort;
  tools?: OpenAIToolDefinition[];
  tool_choice?: 'auto' | 'required' | { type: 'function'; function: { name: string } };
}

const FUGU_MODELS: vscode.LanguageModelChatInformation[] = FUGU_MODEL_VARIANTS.map((model) => ({
  id: model.id,
  name: model.name,
  family: 'fugu',
  version: '1',
  maxInputTokens: FUGU_MAX_INPUT_TOKENS,
  maxOutputTokens: FUGU_MAX_OUTPUT_TOKENS,
  tooltip: `sakana.ai Fugu model (${model.reasoningEffort})`,
  capabilities: {
    toolCalling: true,
    imageInput: false
  }
}));

const NAMAZU_MODEL: vscode.LanguageModelChatInformation = {
  id: 'sakana-namazu',
  name: 'Sakana Namazu',
  family: 'sakana-namazu',
  version: '1.0',
  maxInputTokens: 190464,
  maxOutputTokens: 65536,
  tooltip: 'sakana.ai Sakana Namazu model',
  capabilities: {
    toolCalling: true,
    imageInput: false
  }
};

const MODELS: vscode.LanguageModelChatInformation[] = [
  ...FUGU_MODELS,
  NAMAZU_MODEL
];

export class SakanaChatModelProvider implements vscode.LanguageModelChatProvider {
  constructor(private readonly options: SakanaProviderOptions) { }

  provideLanguageModelChatInformation(_prepare: vscode.PrepareLanguageModelChatModelOptions, _token: vscode.CancellationToken): vscode.ProviderResult<vscode.LanguageModelChatInformation[]> {
    return MODELS;
  }

  async provideLanguageModelChatResponse(
    model: vscode.LanguageModelChatInformation,
    messages: readonly vscode.LanguageModelChatRequestMessage[],
    options: vscode.ProvideLanguageModelChatResponseOptions,
    progress: vscode.Progress<vscode.LanguageModelResponsePart>,
    token: vscode.CancellationToken
  ): Promise<void> {
    const apiKey = await this.options.readApiKey();
    if (!apiKey) {
      throw new Error('sakana.ai API key is not configured. Run "Sakana: Configure API Key".');
    }

    const apiBaseUrl = vscode.workspace.getConfiguration('sakana').get<string>('apiBaseUrl', 'https://api.sakana.ai/v1').replace(/\/$/, '');
    const modelOptions = getFuguModelRequestOptions(model.id);
    const payload: SakanaChatCompletionRequest = {
      model: modelOptions?.apiModelId ?? model.id,
      messages: this.convertMessages(messages),
      stream: false
    };

    if (modelOptions) {
      payload.reasoning_effort = modelOptions.reasoningEffort;
    }

    const tools = this.convertTools(options.tools);
    if (tools) {
      payload.tools = tools;
      payload.tool_choice = this.convertToolMode(options.toolMode, options.tools);
    }

    const controller = new AbortController();
    const cancellation = token.onCancellationRequested(() => controller.abort());

    try {
      const response = await fetch(`${apiBaseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + apiKey
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      const body = await response.json() as SakanaChatCompletionResponse;
      if (!response.ok) {
        const message = body.error?.message ?? `sakana.ai request failed with status ${response.status}`;
        // 認証失敗時はステータスバーの状態を更新する
        if (response.status === 401) {
          this.options.onAuthError();
          const action = await vscode.window.showErrorMessage(
            'sakana.ai: API Key の認証に失敗しました。API Key を確認してください。',
            'API Key を設定'
          );
          if (action === 'API Key を設定') {
            await vscode.commands.executeCommand('sakana.configureApiKey');
          }
        }
        // サブスクリプション未登録の場合はアクション付き通知を表示する
        if (response.status === 402 || /no active subscription/i.test(message)) {
          const action = await vscode.window.showErrorMessage(
            'sakana.ai: アクティブなサブスクリプションがありません。sakana.ai でサブスクリプションを確認してください。',
            'サブスクリプションを管理'
          );
          if (action === 'サブスクリプションを管理') {
            await vscode.env.openExternal(vscode.Uri.parse('https://console.sakana.ai/billing'));
          }
        }
        throw new Error(message);
      }

      this.reportResponse(body.choices?.[0], progress);

      this.options.onUsage({
        totalTokens: body.usage?.total_tokens,
        tokenLimit: body.usage?.token_limit
      });
    } finally {
      cancellation.dispose();
    }
  }

  async provideTokenCount(_model: vscode.LanguageModelChatInformation, text: string | vscode.LanguageModelChatRequestMessage, _token: vscode.CancellationToken): Promise<number> {
    const plain = typeof text === 'string' ? text : this.messageToText(text);
    return estimateTokenCount(plain);
  }

  private convertMessages(messages: readonly vscode.LanguageModelChatRequestMessage[]): OpenAIChatMessage[] {
    const result: OpenAIChatMessage[] = [];

    for (const message of messages) {
      if (message.role === vscode.LanguageModelChatMessageRole.Assistant) {
        const text = this.extractTextParts(message.content);
        const toolCalls = message.content
          .filter((part): part is vscode.LanguageModelToolCallPart => part instanceof vscode.LanguageModelToolCallPart)
          .map((part) => ({
            id: part.callId,
            type: 'function' as const,
            function: {
              name: part.name,
              arguments: JSON.stringify(part.input)
            }
          }));

        const assistantMessage: OpenAIChatMessage = {
          role: 'assistant',
          content: text.length > 0 ? text : null
        };

        if (toolCalls.length > 0) {
          assistantMessage.tool_calls = toolCalls;
        }

        result.push(assistantMessage);
        continue;
      }

      const text = this.extractTextParts(message.content);
      if (text.length > 0) {
        result.push({ role: 'user', content: text });
      }

      for (const part of message.content) {
        if (part instanceof vscode.LanguageModelToolResultPart) {
          result.push({
            role: 'tool',
            tool_call_id: part.callId,
            content: this.toolResultToText(part)
          });
        }
      }
    }

    return result;
  }

  private convertTools(tools?: readonly vscode.LanguageModelChatTool[]): OpenAIToolDefinition[] | undefined {
    if (!tools || tools.length === 0) {
      return undefined;
    }

    return tools.map((tool) => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.inputSchema ?? { type: 'object', properties: {} }
      }
    }));
  }

  private convertToolMode(
    toolMode: vscode.LanguageModelChatToolMode,
    tools?: readonly vscode.LanguageModelChatTool[]
  ): SakanaChatCompletionRequest['tool_choice'] {
    if (!tools || tools.length === 0) {
      return 'auto';
    }

    if (toolMode === vscode.LanguageModelChatToolMode.Required) {
      if (tools.length === 1) {
        return { type: 'function', function: { name: tools[0].name } };
      }
      return 'required';
    }

    return 'auto';
  }

  private reportResponse(choice: SakanaChatCompletionChoice | undefined, progress: vscode.Progress<vscode.LanguageModelResponsePart>): void {
    const message = choice?.message;
    if (!message) {
      return;
    }

    const content = this.extractContent(message);
    if (content.length > 0) {
      progress.report(new vscode.LanguageModelTextPart(content));
    }

    for (const toolCall of message.tool_calls ?? []) {
      progress.report(new vscode.LanguageModelToolCallPart(
        toolCall.id,
        toolCall.function.name,
        this.parseToolCallInput(toolCall.function.arguments)
      ));
    }
  }

  private parseToolCallInput(argumentsJson: string | undefined): object {
    if (!argumentsJson) {
      return {};
    }

    try {
      const input = JSON.parse(argumentsJson) as unknown;
      return input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    } catch {
      throw new Error(`sakana.ai returned invalid tool call arguments: ${argumentsJson}`);
    }
  }

  private messageToText(message: vscode.LanguageModelChatRequestMessage): string {
    const parts: string[] = [this.extractTextParts(message.content)];

    for (const part of message.content) {
      if (part instanceof vscode.LanguageModelToolCallPart) {
        parts.push(JSON.stringify({ tool: part.name, input: part.input }));
      } else if (part instanceof vscode.LanguageModelToolResultPart) {
        parts.push(this.toolResultToText(part));
      }
    }

    return parts.filter((value) => value.length > 0).join('\n');
  }

  private extractTextParts(content: readonly (vscode.LanguageModelInputPart | unknown)[]): string {
    return content
      .map((part) => {
        if (part instanceof vscode.LanguageModelTextPart) {
          return part.value;
        }

        if (typeof part === 'string') {
          return part;
        }

        return '';
      })
      .filter((value) => value.length > 0)
      .join('\n');
  }

  private toolResultToText(part: vscode.LanguageModelToolResultPart): string {
    return part.content
      .map((item) => {
        if (item instanceof vscode.LanguageModelTextPart) {
          return item.value;
        }

        if (typeof item === 'string') {
          return item;
        }

        return '';
      })
      .filter((value) => value.length > 0)
      .join('\n');
  }

  private extractContent(message: SakanaChatCompletionChoice['message']): string {
    const content = message?.content;
    if (typeof content === 'string') {
      return content;
    }

    if (Array.isArray(content)) {
      return content
        .map((item) => item.text ?? '')
        .filter((value) => value.length > 0)
        .join('');
    }

    return '';
  }
}
