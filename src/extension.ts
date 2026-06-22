import * as vscode from 'vscode';
import { SakanaChatModelProvider } from './provider';
import { SakanaStatusBar } from './statusBar';

const API_KEY_SECRET = 'sakana.apiKey';
const OVERVIEW_URL = 'https://console.sakana.ai/overview';

export function activate(context: vscode.ExtensionContext): void {
  const statusBar = new SakanaStatusBar();

  const openOverview = vscode.commands.registerCommand('sakana.openOverview', async () => {
    await vscode.env.openExternal(vscode.Uri.parse(OVERVIEW_URL));
  });

  const configureApiKey = vscode.commands.registerCommand('sakana.configureApiKey', async () => {
    const currentValue = await context.secrets.get(API_KEY_SECRET);
    const apiKey = await vscode.window.showInputBox({
      title: 'sakana.ai API Key',
      prompt: 'Enter your sakana.ai API key',
      password: true,
      value: currentValue ?? '',
      ignoreFocusOut: true,
      validateInput: (value) => value.trim().length === 0 ? 'API key is required.' : undefined
    });

    if (!apiKey) {
      return;
    }

    await context.secrets.store(API_KEY_SECRET, apiKey.trim());
    vscode.window.showInformationMessage('sakana.ai API key was updated.');
  });

  const resetTokenUsage = vscode.commands.registerCommand('sakana.resetTokenUsage', () => {
    statusBar.resetUsage();
    vscode.window.showInformationMessage('sakana.ai token usage has been reset.');
  });

  const provider = new SakanaChatModelProvider({
    readApiKey: async () => {
      const apiKey = await context.secrets.get(API_KEY_SECRET);
      if (apiKey) {
        return apiKey;
      }

      const selected = await vscode.window.showInformationMessage(
        'sakana.ai API key is required to use fugu models.',
        'Configure API Key'
      );

      if (selected === 'Configure API Key') {
        await vscode.commands.executeCommand('sakana.configureApiKey');
        return context.secrets.get(API_KEY_SECRET);
      }

      return undefined;
    },
    onUsage: (usage) => {
      statusBar.recordUsage(usage.totalTokens, usage.tokenLimit);
    }
  });

  context.subscriptions.push(
    statusBar,
    openOverview,
    configureApiKey,
    resetTokenUsage,
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('sakana.tokenLimit')) {
        statusBar.refresh();
      }
    }),
    vscode.lm.registerLanguageModelChatProvider('sakana-ai', provider)
  );
}

export function deactivate(): void { }
