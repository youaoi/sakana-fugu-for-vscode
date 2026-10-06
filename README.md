# sakana-fugu-for-vscode

VS Code Chat で sakana.ai の `fugu` / `fugu-ultra` / `sakana-namazu` を使うための拡張です。

## 機能

- VS Code Chat の Language Model Provider として `sakana.ai` を追加
- モデル `fugu` / `fugu-ultra` / `sakana-namazu` を提供
- 日本語特化モデル Sakana Namazu（コンテキストウィンドウ 256K tokens）に対応
- ステータスバーにトークン利用状況を表示
- ステータスバーのホバーで「利用 / 上限 / 残り」を表示
- ステータスバーのクリックまたはホバーリンクから `https://console.sakana.ai/overview` を開く

## 設定

- `sakana.apiBaseUrl`: API ベース URL（デフォルト: `https://api.sakana.ai/v1`）
- `sakana.tokenLimit`: 任意の利用上限トークン（0 は未設定）

## 使い方

1. コマンドパレットで **Sakana: Configure API Key** を実行し API キーを登録
2. VS Code Chat のモデル選択から `sakana.ai` の `Fugu`、`Fugu Ultra`、または `Sakana Namazu` を選択
3. ステータスバーでトークン使用状況を確認（必要なら **Sakana: Reset Token Usage** でリセット）
