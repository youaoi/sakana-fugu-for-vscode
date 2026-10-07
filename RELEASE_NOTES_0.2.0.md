# Release Notes 0.2.0

推奨タグ: `v0.2.0`

## Summary

Fugu 系モデルの推論強度を選べるようになり、日本語特化モデル Sakana Namazu を追加しました。トークン利用状況の見積もりも保守的な計算に変更しました。

## Highlights

- Fugu、Fugu Ultra、Fugu Max で `High` / `XHigh` を選択可能
- Sakana Namazu（256K context）を追加
- Fugu 系モデルの VS Code 登録値を入力991,808・出力予約8,192の合計1,000,000 tokensに設定
- ASCIIとそれ以外の文字を分けた保守的なトークン見積もりを採用

## User Impact

- モデル一覧で推論強度を選んで利用できます
- Sakana Namazu を VS Code Chat から選択できます
- ステータスバーに表示するトークン利用状況が以前より保守的な概算になります

## Package

- VSIX: `sakana-fugu-for-vscode-0.2.0.vsix`
