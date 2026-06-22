import * as vscode from 'vscode';

const OVERVIEW_URL = 'https://console.sakana.ai/overview';

/** API Key の状態 */
type ApiKeyState = 'ok' | 'missing' | 'invalid';

export class SakanaStatusBar implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem;
  private usedTokens = 0;
  private dynamicLimit?: number;
  private apiKeyState: ApiKeyState = 'missing';

  constructor() {
    this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    this.item.name = 'sakana.ai token status';
    this.item.command = 'sakana.openOverview';
    this.item.show();
    this.refresh();
  }

  /**
   * API Key の状態を更新してステータスバーを再描画する
   * @param state 'ok' | 'missing' | 'invalid'
   */
  public setApiKeyState(state: ApiKeyState): void {
    this.apiKeyState = state;
    this.refresh();
  }

  public recordUsage(totalTokens?: number, tokenLimit?: number): void {
    if (typeof totalTokens === 'number' && Number.isFinite(totalTokens) && totalTokens > 0) {
      this.usedTokens += totalTokens;
    }

    if (typeof tokenLimit === 'number' && Number.isFinite(tokenLimit) && tokenLimit > 0) {
      this.dynamicLimit = tokenLimit;
    }

    this.refresh();
  }

  public resetUsage(): void {
    this.usedTokens = 0;
    this.refresh();
  }

  public refresh(): void {
    const configuredLimit = vscode.workspace.getConfiguration('sakana').get<number>('tokenLimit', 0);
    const limit = this.dynamicLimit ?? (configuredLimit > 0 ? configuredLimit : undefined);
    const remaining = typeof limit === 'number' ? Math.max(limit - this.usedTokens, 0) : undefined;

    // API Key 未設定・認証失敗時は警告アイコンを表示する
    if (this.apiKeyState !== 'ok') {
      this.item.text = '$(warning) Sakana';
      this.item.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    } else {
      this.item.text = typeof limit === 'number'
        ? `$(sakana-logo) Sakana ${this.usedTokens}/${limit}`
        : `$(sakana-logo) Sakana ${this.usedTokens}`;
      this.item.backgroundColor = undefined;
    }

    const lines: string[] = ['**sakana.ai token usage**', ''];

    // API Key 状態に応じた警告メッセージを追加する
    if (this.apiKeyState === 'missing') {
      lines.push('> $(warning) **API Key が未設定です**', '');
    } else if (this.apiKeyState === 'invalid') {
      lines.push('> $(error) **API Key の認証に失敗しました**', '');
    }

    lines.push(
      `- Used: ${this.usedTokens.toLocaleString()}`,
      `- Limit: ${typeof limit === 'number' ? limit.toLocaleString() : 'unknown'}`,
      `- Remaining: ${typeof remaining === 'number' ? remaining.toLocaleString() : 'unknown'}`,
      '',
      `[$(key) API Key を設定](command:sakana.configureApiKey)`,
      `[$(link-external) sakana.ai overview](${OVERVIEW_URL})`
    );

    const tooltip = new vscode.MarkdownString(lines.join('\n'));
    tooltip.isTrusted = true;
    tooltip.supportThemeIcons = true;

    this.item.tooltip = tooltip;
  }

  public dispose(): void {
    this.item.dispose();
  }
}
