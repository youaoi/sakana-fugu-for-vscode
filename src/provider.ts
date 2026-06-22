import * as vscode from 'vscode';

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

interface SakanaChatCompletionChoice {
  message?: {
    content?: string | Array<{ type?: string; text?: string }>;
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

const MODELS: vscode.LanguageModelChatInformation[] = [
  {
    id: 'fugu',
    name: 'Fugu',
    family: 'fugu',
    version: '1',
    maxInputTokens: 120000,
    maxOutputTokens: 8192,
    tooltip: 'sakana.ai fugu model',
    capabilities: {
      toolCalling: true,
      imageInput: false
    }
  },
  {
    id: 'fugu-ultra',
    name: 'Fugu Ultra',
    family: 'fugu',
    version: '1',
    maxInputTokens: 120000,
    maxOutputTokens: 8192,
    tooltip: 'sakana.ai fugu ultra model',
    capabilities: {
      toolCalling: true,
      imageInput: false
    }
  }
];

export class SakanaChatModelProvider implements vscode.LanguageModelChatProvider {
  constructor(private readonly options: SakanaProviderOptions) { }

  provideLanguageModelChatInformation(_prepare: vscode.PrepareLanguageModelChatModelOptions, _token: vscode.CancellationToken): vscode.ProviderResult<vscode.LanguageModelChatInformation[]> {
    return MODELS;
  }

  async provideLanguageModelChatResponse(
    model: vscode.LanguageModelChatInformation,
    messages: readonly vscode.LanguageModelChatRequestMessage[],
    _options: vscode.ProvideLanguageModelChatResponseOptions,
    progress: vscode.Progress<vscode.LanguageModelResponsePart>,
    token: vscode.CancellationToken
  ): Promise<void> {
    const apiKey = await this.options.readApiKey();
    if (!apiKey) {
      throw new Error('sakana.ai API key is not configured. Run "Sakana: Configure API Key".');
    }

    const apiBaseUrl = vscode.workspace.getConfiguration('sakana').get<string>('apiBaseUrl', 'https://api.sakana.ai/v1').replace(/\/$/, '');
    const payload = {
      model: model.id,
      messages: messages.map((message) => ({
        role: message.role === vscode.LanguageModelChatMessageRole.Assistant ? 'assistant' : 'user',
        content: this.toText(message.content)
      })),
      stream: false
    };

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

      const content = this.extractContent(body.choices?.[0]);
      if (content.length > 0) {
        progress.report(new vscode.LanguageModelTextPart(content));
      }

      this.options.onUsage({
        totalTokens: body.usage?.total_tokens,
        tokenLimit: body.usage?.token_limit
      });
    } finally {
      cancellation.dispose();
    }
  }

  async provideTokenCount(_model: vscode.LanguageModelChatInformation, text: string | vscode.LanguageModelChatRequestMessage, _token: vscode.CancellationToken): Promise<number> {
    const plain = typeof text === 'string' ? text : this.toText(text.content);
    return Math.max(1, Math.ceil(plain.length / 4));
  }

  private toText(content: readonly (vscode.LanguageModelInputPart | unknown)[]): string {
    const values = content.map((part) => {
      if (part instanceof vscode.LanguageModelTextPart) {
        return part.value;
      }

      if (typeof part === 'string') {
        return part;
      }

      return '';
    }).filter((value) => value.length > 0);

    return values.join('\n');
  }

  private extractContent(choice?: SakanaChatCompletionChoice): string {
    const content = choice?.message?.content;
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
