# Changelog

## [Unreleased]

### Added

- VS Code Chat のモデル一覧に日本語特化モデル Sakana Namazu（`sakana-namazu`、256K context）を追加

## [0.1.0] - 2026-06-23

### Fixed

- Agent モードでファイル編集などのツール呼び出しが動作しない問題を修正
  - `ProvideLanguageModelChatResponseOptions` の `tools` / `toolMode` を sakana.ai API の `tools` / `tool_choice` に転送
  - 会話履歴の `LanguageModelToolCallPart` / `LanguageModelToolResultPart` を OpenAI 互換形式に変換
  - API レスポンスの `tool_calls` を `LanguageModelToolCallPart` として VS Code に返却

## [0.0.1] - 2026-06-22

### Added

- VS Code Chat の Language Model Provider として `sakana.ai` を追加
- モデル `fugu` / `fugu-ultra` を提供（最大入力トークン 120,000 / 最大出力 8,192）
- ステータスバーにトークン利用状況を表示（使用数 / 上限 / 残り）
- ステータスバーホバーで `console.sakana.ai/overview` へのリンクを表示
- API Key の設定・更新コマンド（`Sakana: Configure API Key`）
- トークン利用状況リセットコマンド（`Sakana: Reset Token Usage`）
- API Key 未設定・認証失敗時のステータスバー警告表示
- サブスクリプション未登録時の通知（`console.sakana.ai/billing` へ誘導）
