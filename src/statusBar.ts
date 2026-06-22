import * as vscode from 'vscode';

const OVERVIEW_URL = 'https://console.sakana.ai/overview';

export class SakanaStatusBar implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem;
  private usedTokens = 0;
  private dynamicLimit?: number;

  constructor() {
    this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    this.item.name = 'sakana.ai token status';
    this.item.command = 'sakana.openOverview';
    this.item.show();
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

    this.item.text = typeof limit === 'number'
      ? `$(symbol-number) Sakana ${this.usedTokens}/${limit}`
      : `$(symbol-number) Sakana ${this.usedTokens}`;

    const tooltip = new vscode.MarkdownString([
      '**sakana.ai token usage**',
      '',
      `- Used: ${this.usedTokens.toLocaleString()}`,
      `- Limit: ${typeof limit === 'number' ? limit.toLocaleString() : 'unknown'}`,
      `- Remaining: ${typeof remaining === 'number' ? remaining.toLocaleString() : 'unknown'}`,
      '',
      `[Open sakana.ai overview](${OVERVIEW_URL})`
    ].join('\n'));
    tooltip.isTrusted = true;

    this.item.tooltip = tooltip;
  }

  public dispose(): void {
    this.item.dispose();
  }
}
