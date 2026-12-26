# Sonido Homepage

[Atmospheric Glass DESIGN.md](https://github.com/google-labs-code/design.md/blob/main/examples/atmospheric-glass/DESIGN.md) と [Material 3 Canonical Layouts](https://m3.material.io/foundations/layout/canonical-examples/overview) をベースに設計した、Sonido の個人ホームページです。  
音楽をテーマにした動く背景の上に、X・GitHub・Note・Bluesky・YouTube・Twitch・Letterboxd のリンク、Works、Note 記事ブラウザ、映画レビュー、ゲームスクリーンショットギャラリーを配置しています。

## 特徴

- **音楽系ダイナミック背景（Sound Wave Canvas）**:
  - Atmospheric Glass の Primary Canvas（Deep Blue `#1E3A8A`・Vivid Purple `#7E22CE`・Soft Pink `#DB2777`）のオーロラ光
  - 複数層の流れるサウンドウェーブリボンと下部の音響スペクトラムバー
  - ポインター移動への共鳴と、画面クリックで広がる音響波紋（Ripple）
  - Supporting Pane から `Aurora` / `Pulse` / `Calm` の 3 モードを切り替え可能（`prefers-reduced-motion` 対応）
- **Atmospheric Glass デザインシステム準拠**:
  - Level 1（動的背景＋グレイン）、Level 2（Standard Glass `blur(20px)`, `rgba(255,255,255,0.1)`, `rounded-lg`）、Level 3（Elevated Glass `blur(40px)`, `rgba(255,255,255,0.2)`, `rounded-xl`）の3層構造と 1px 光沢ボーダー
- **Material 3 Canonical Layouts**:
  - **Supporting Pane**: Expanded（960px〜）では左に Primary Pane・右に固定 Supporting Pane、Medium（600–959px）では Supporting Pane が 2 列グリッドへ移行、Compact（〜599px）では 1 列にスタック
  - **Feed**: Works（制作物ピックアップ）、Films（Letterboxd 映画レビュー）、Gallery プレビューを 2 列（Compact で 1 列）で表示し、専用ギャラリーページ（`gallery.html`）では全幅 3 列グリッド（Medium 2 列 / Compact 1 列）＋並び替え・絞り込み・拡大ライトボックスを提供
  - **List-Detail**: Note 記事一覧から記事を選ぶと詳細ペイン（日付・タイトル・要約・記事リンク）が即座に切り替わる構造＋リアルタイム検索
- **ビルド不要の静的構成**: HTML / CSS / JS のみで構成され、GitHub Pages 等にそのまま公開可能

## ファイル構成

- `index.html` — M3 Supporting Pane / List-Detail のトップページ構造・フォント・SVGファビコン
- `gallery.html` — ゲームスクリーンショット専用の 3 列ワイドギャラリーページ（並び替え・ゲーム別絞り込み・ライトボックス対応）
- `styles.css` — Atmospheric Glass のトークン定義、ガラス階層、M3 ウィンドウサイズクラス（Expanded / Medium / Compact）のレスポンシブ設計
- `data.js` — プロフィール、各種 SNS・配信リンク（X / GitHub / Note / Bluesky / YouTube / Twitch / Letterboxd）、Works（制作物）、Note 記事、Films（映画レビュー）、Gallery（スクリーンショット）の設定データ
- `assets/screenshots/ff14/` — Final Fantasy XIV のスクリーンショット画像を配置するフォルダ
- `assets/screenshots/vrchat/` — VRChat のスクリーンショット画像を配置するフォルダ
- `main.js` — 音楽系サウンドウェーブ Canvas 背景、モード切替、List-Detail 選択、リアルタイム検索
- `scripts/sync-content.mjs` — GitHub の Pinned リポジトリ、Note RSS、Letterboxd RSS を取得し、`data.js` の `works` / `notes` / `films` を自動更新する同期スクリプト
- `.github/workflows/sync-content.yml` — 毎日 JST 06:00 および手動実行（`workflow_dispatch`）で `data.js` を自動同期・コミットする GitHub Actions ワークフロー

## GitHub Pin・Note 記事・Letterboxd の自動同期

`.github/workflows/sync-content.yml` により、**毎日 JST 06:00** に `github.com/son1do` の Pinned リポジトリ、`note.com/sonido3/rss`、`letterboxd.com/Sonido3/rss/` を取得し、変更があれば `data.js` を自動コミットします。

- **GitHub から手動で今すぐ同期する**: リポジトリの **Actions > Sync GitHub Pins, Note, and Letterboxd > Run workflow** をクリック
- **ローカルで同期を実行する**:

```powershell
node scripts/sync-content.mjs
```

（※既存の `works` や `notes` にある手動調整済みの説明文は、同じ URL の項目であれば自動で維持されます）

## URL・Note 記事の編集方法

`data.js` 内の `window.SONIDO_DATA` を書き換えるだけで内容を更新できます。

1. `platforms` 配列の各項目（`x`, `github`, `note`, `bluesky`, `youtube`, `twitch`）の `handle`・`description`・`url` を編集してください。
2. `works` 配列に制作物や GitHub リポジトリ（`title`, `category`, `stack`, `description`, `url`）を追加・編集してください。
3. `notes` 配列に Note の記事（`title`, `date`, `summary`, `url`）を追加・編集してください。
4. スクリーンショットを追加したい場合は、`assets/screenshots/ff14/`（Final Fantasy XIV）または `assets/screenshots/vrchat/`（VRChat）に画像（`.png` / `.jpg` / `.webp` 等）を入れ、`node scripts/sync-content.mjs` を実行するか GitHub にプッシュするだけで自動反映されます（タイトルやコメントを個別に編集したい場合は `data.js` の `screenshots` を編集してください）。
5. 必要に応じて `site` の `subtitle` や `about` の文章を書き換えてください。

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
