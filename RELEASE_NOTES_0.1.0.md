# Release Notes 0.1.0

推奨タグ: v0.1.0

## Summary

0.1.0 では、Agent モードでのツール呼び出し（ファイル編集など）をサポートしました。

## Highlights

- Agent モードでファイル編集などのツール呼び出しに対応
- VS Code の `tools` / `toolMode` を sakana.ai API の `tools` / `tool_choice` に転送
- 会話履歴のツール呼び出し・結果を OpenAI 互換形式に変換
- API レスポンスの `tool_calls` を VS Code に返却

## User Impact

- VS Code Chat の Agent モードで sakana.ai モデルを使い、ファイル編集などのツール操作が可能になりました
- これまで Agent モードでツール呼び出しが動作しない問題が解消されました

## Package

- VSIX: sakana-fugu-for-vscode-0.1.0.vsix
