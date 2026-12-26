# Sonido Homepage

Atmospheric Glass（Glassmorphism）デザインシステムをベースにした、Sonido の個人ホームページです。  
X・GitHub・Note のプロフィールリンクと、Note の記事一覧をまとめて掲載できます。

## 特徴

- **動く背景（Atmospheric Mesh Gradient）**: Deep Blue (`#1E3A8A`)・Vivid Purple (`#7E22CE`)・Soft Pink (`#DB2777`) の光が滑らかに揺らめき、ポインター操作にも反応する Canvas 背景＋微細なグレイン質感（`prefers-reduced-motion` 対応）
- **Glassmorphism UI**: `backdrop-filter` による 2 段階のガラスコンテナ（Standard / Elevated）と光沢ボーダー
- **Note 記事のリアルタイム絞り込み**: タイトル・概要・日付によるキーワード検索
- **ビルド不要の静的構成**: HTML / CSS / JS のみで構成されており、GitHub Pages や Cloudflare Pages にそのまま公開可能

## ファイル構成

- `index.html` — ページ構造・フォント・SVGファビコン
- `styles.css` — Atmospheric Glass のカラートークン・Glassmorphism スタイル・レスポンシブ設計
- `data.js` — プロフィール、X / GitHub / Note の URL、Note 記事一覧の設定データ
- `main.js` — 動的メッシュグラデーション背景の描画、データレンダリング、記事検索、ヘッダースクロール制御

## URL・Note 記事の編集方法

`data.js` 内の `window.SONIDO_DATA` を書き換えるだけで内容を更新できます。

1. `platforms` 配列の各項目（`x`, `github`, `note`）の `handle`・`description`・`url` を自分のアカウント情報に変更してください。
2. `notes` 配列に Note の記事（`title`, `date`, `summary`, `url`）を追加・編集してください。
3. 必要に応じて `site` の `subtitle` や `about` の文章を書き換えてください。

## ローカルでの確認方法

ブラウザで `index.html` を直接開くか、任意の簡易 HTTP サーバーで起動してください。

```powershell
# Python が入っている場合
py -m http.server 8000
```

起動後、`http://localhost:8000` にアクセスして表示を確認できます。

## 公開方法（GitHub Pages の例）

1. このリポジトリを GitHub にプッシュします。
2. リポジトリの **Settings > Pages** を開きます。
3. **Source** に `Deploy from a branch`、ブランチに `main`（フォルダ `/ (root)`）を選択して保存します。
