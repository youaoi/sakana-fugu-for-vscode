# Changelog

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
