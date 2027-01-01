# Sonido/Acuerdo

**Membrane** インタラクティブデザインと [Material 3 Canonical Layouts](https://m3.material.io/foundations/layout/canonical-examples/overview) を組み合わせて構築した、Sonido/Acuerdo の個人ホームページです。  
**Live**: [https://son1do.github.io/Acuerdo/](https://son1do.github.io/Acuerdo/)

![Sonido/Acuerdo コズミック時空メッシュヒーロー](./assets/readme/home-hero.webp)

---

## プレビュー

| ホーム（6 タブ統合・Recent Updates・World プレビュー） | Gallery（3D モメンタムカルーセル & Auto 速度調整） |
| :---: | :---: |
| ![ホームコンテンツ](./assets/readme/home-content.webp) | ![Gallery 3D カルーセル](./assets/readme/gallery-3d.webp) |

| World（物理屈折リキッドガラスリング） | Movie（YouTube 埋め込みシアター・音量同期） |
| :---: | :---: |
| ![World ページ](./assets/readme/world.webp) | ![Movie ページ](./assets/readme/movie.webp) |

| Films（Letterboxd 連携・Fan-Stack Deck & 評価分布） | Contact & Orbital Rhythm ミニゲーム |
| :---: | :---: |
| ![Films ページ](./assets/readme/films.webp) | ![Contact ページ](./assets/readme/contact.webp) |

---

## 特徴

- **Membrane 50×30 コズミック時空メッシュヒーロー（100vh）**:
  - 深宇宙グラデーション・淡く呼吸する星雲・対角線の天の川ダスト帯・色温度の異なる多層パララックス星空・楕円軌道リング＆周回衛星・流れ星に、50×30 頂点のスプリング物理メッシュを重ねて Canvas 2D でリアルタイム描画
  - スプリング物理（`SPRING = 0.025`, `DAMPING = 0.93`, `SPREAD = 0.18`）によるカーソル反発・星座ライン接続・クリック重力波リップル＆星屑パーティクル・ダブルクリック流れ星トリガー・スクロール連動ディープフェード・常時呼吸アニメーション
  - 画面中央のウォームアイボリー（`#f5ebd2`）から外周のクールグレー（`#82828c`）への頂点カラー補間、コンテンツ領域の自動減光（Content Zone Dimming）、GSAP によるフェード＆スタッガー入場（`prefers-reduced-motion` 対応）
- **タイポグラフィ & ダークサーフェス**:
  - **Playfair Display**（見出し）× **Geist / Noto Sans JP**（本文・UI）の 2 系統タイポグラフィと、`#08080a` / `#101013` / `#141418` の落ち着いたダークサーフェス＋極薄ヘアライン
- **Material 3 Canonical Layouts**:
  - **Supporting Pane**: Expanded（960px〜）では左に Primary Pane（6 タブ統合）・右に固定 Supporting Pane（Recent Updates 5 件・All / Work / Note / Film / Movie カテゴリ絞り込み付き＋World ランダムプレビューカード）、Medium（〜959px）では 1 列スタックへ移行
  - **ナビゲーション & 横断検索**: モバイル（〜768px）向けスライドドロワーナビ、および `Ctrl+K` / `⌘K` で全ページ・Works・Note・Films・Movie・World を横断検索＆即ジャンプできるコマンドパレットを搭載
  - **Tabbed Content & Feed / Editorial**: トップページの **Works / Note / Films / Music / Gallery / Links** をスライディングインジケーター付きタブ切り替え UI に統合（URL ハッシュと連動）。Works は GitHub の作成日・更新日・スター数・言語別内訳バー・URL クエリ同期に対応し、Films（Letterboxd）は RSS＋エクスポート CSV 統合による邦題・原題併記・視聴統計サマリー・SVG スター評価・割合ツールチップ＆伸長アニメ付き評価分布・レビューあり絞り込み＋レビュー全文展開に対応
  - **Gallery（Grid / 3D モメンタムカルーセル）**: 専用ギャラリーページ（`gallery.html`）では年別フィルタ・列数密度切替（2 / 3 / 4 列）・**Grid / 3D モメンタムカルーセル表示切替**（スプリング慣性物理・中央カード 3D ポインターチルト・Auto スクロール＆速度スライダー・`?view=3d&shot=N` URL 同期・FLIP 拡大＆モーダル同期スライド）・並び替え・差分追記の無限スクロール・ライトボックスを提供
  - **List-Detail**: Note 記事一覧から記事を選ぶと詳細ペインが即座に切り替わる構造＋日本語揺れ吸収・複数語 AND 検索・ハイライト表示・読了目安（一覧／カード／詳細）・記事リンクコピーボタン・モバイル選択時自動スクロール
  - **ライトボックス & 共有 UX**: スワイプ送り・前後先読みプリロード・中央自動スムーズ追従フィルムストリップ（最大 11 枚）・スライドショー自動再生（進行バー＆`Space` キー切替対応）・URL パーマリンク（`?photo=...`）＆リンクコピーボタン・サイト共通の画像読み込み失敗フォールバック＆ワンクリック再試行・フォーカストラップ＆復帰
  - **OGP / PWA / 高速遷移**: トップ＆全サブページ別の 1200×630 OGP 画像（`assets/ogp.png`・`assets/ogp/*.png`）、JSON-LD 構造化データ、`manifest.webmanifest`、Speculation Rules ホバープリレンダー、ヘッダー固定 View Transitions、オフライン表示バナー＆新バージョン更新通知トースト付き Service Worker を設定済み
- **ビルド不要の静的構成**: HTML / CSS / JS のみで構成され、GitHub Pages 等にそのまま公開可能

## ファイル構成

- `index.html` — Membrane 100vh ヒーロー＋M3 Supporting Pane / 6 タブ統合のトップページ
- `works.html` — GitHub の全公開リポジトリ一覧ページ（キーワード検索・言語フィルタ・Pinned 強調・Active 更新バッジ・GitHub Topics ピル＆最新リリースバッジ・言語別内訳バー・リポジトリ詳細クイックモーダル・Live URL 表示対応）
- `notes.html` — Note 記事（アイキャッチ自動表示・List / Cards 切替・Note 公式ハッシュタグ同期＆クリック連動折りたたみバー・並び替え・年別フィルタ・NEW バッジ・前後ナビ＆`?note=` パーマリンク・検索ハイライト）の専用ページ
- `films.html` — Letterboxd 映画レビュー（邦題・原題併記・Grid / Fan-Stack Deck 表示切替・キーワード検索・SVG スター・評価分布ヒストグラム・統計カード連動フィルタ・視聴年＆レビューありフィルタ・全文展開・視聴日／評価／公開年ソート対応）の専用ページ
- `music.html` — お気に入りの Spotify / YouTube プレイリストを曲リスト＆各サービスへのリンクカードでまとめた専用ページ（曲検索付き）
- `movie.html` — YouTube（`@sonido333`）の全動画アーカイブ＆埋め込みシアター専用ページ（RSS＋チャンネル全件自動同期・YouTube IFrame API による初期音量 30%＆双方向スライダー・ミュート切替・再生速度切替・再生位置レジューム保存・`Auto Next` 連続再生＆再生中カード光輪追従・ワイド表示・アンビエントグロー・キーボードショートカット・カテゴリ絞り込み・検索・`?v=` パーマリンク対応）
- `gallery.html` — ゲームスクリーンショット・リアル写真・イラスト専用のワイドギャラリーページ（All / Game / Photo / Art タブ切替・年別フィルタ・密度切替・Grid / 3D モメンタムカルーセル切替＆Auto 速度スライダー・シークバー・アンビエントグロー・並び替え・無限スクロール・スライドショー対応ライトボックス）
- `world.html` — Snell の法則による物理屈折リキッドガラスリングで情景を巡るフルビューポート専用ページ（オンデマンド背景読み込み・オービット軌道線＆`01 / NN` カウンター・Auto 回転トグル＆`Space` 一時停止・フォーカル色光輪パルス・フルスクリーン拡大鑑賞モード対応）
- `links.html` — SNS・GitHub・Note・YouTube・Twitch・Letterboxd・VRChat の全 9 アカウントを 3×3 カード（ブランドカラーホバー・サイト内ライブ件数バッジ・ハンドルコピー＆トースト通知・オフライン生成 QR コードモーダル付き）でまとめた専用リンクページ
- `about.html` — プロフィール・Favorites・Environment、FinalFantasy XIV キャラクター紹介、VRChat アバター紹介を `Profile / FinalFantasy XIV / VRChat` タブで切り替えられる専用ページ
- `contact.html` — Cloudflare Workers 経由で Discord Webhook へ安全に送信する専用お問い合わせページ（カテゴリ別 Embed 色分け・下書き自動保存・右カラムに難易度切替＆ランク付き「Orbital Rhythm」ミニゲーム）
- `feed.xml` — Works・Note・Films・Movie の最新更新を自動生成する RSS 2.0 フィード
- `robots.txt` / `sitemap.xml` / `opensearch.xml` / `llms.txt` / `humans.txt` / `.well-known/security.txt` — 検索エンジン・ブラウザ OpenSearch・AI クローラー案内、全 11 ページサイトマップ、制作クレジット、セキュリティ連絡先
- `.github/dependabot.yml` / `.github/workflows/secret-scan.yml` / `.github/workflows/lighthouse.yml` — GitHub Actions の自動依存更新（毎日 09:00 JST・3 日クールダウン）・Gitleaks シークレット漏洩スキャン・週次 Lighthouse 計測ワークフロー
- `favicon.ico` / `assets/icon.svg` / `assets/apple-touch-icon.png` / `assets/icon-192.png` / `assets/icon-512.png` — マルチデバイス＆PWA 対応アイコン一式
- `.github/workflows/deploy-pages.yml` — `main` プッシュおよび自動同期完了時に公開用アセットのみ（`scripts/`・`worker/` 等を除外）を GitHub Pages へ自動デプロイするワークフロー
- `404.html` / `offline.html` — Membrane デザイン準拠のカスタム 404 ページ（ランダム遷移・コマンドパレット・ランダム World 背景＆アーカイブ豆知識）と専用オフラインフォールバックページ
- `data/` — `sync-content.mjs` が並行生成するセクション別 JSON（`summary.json` / `works.json` / `notes.json` / `films.json` / `movies.json` / `gallery.json`）
- `scripts/check-site.mjs` / `scripts/smoke-test.mjs` — 全 HTML のナビ・重複 ID・SEO メタ・見出し階層＆`alt`・`noopener`・パフォーマンスバジェット・XML 整合・CSS 構文・`sw.js` プリキャッシュ・任意外部リンク切れ検査、およびヘッドレスブラウザによる全 11 ページ Desktop/Mobile 自動スモークテスト
- `styles.css` — Membrane カラー・タイポグラフィ・共通 UI・M3 レスポンシブブレイクポイントのベーススタイル
- `css/` — ページ／機能別に分割した専用スタイルシート（各ページで必要なもののみ読み込み）
  - `css/works.css` — Works 強化スタイル（Pinned / リスト表示 / Topics / リリースバッジ / Active）
  - `css/notes.css` — Note 強化スタイル（アイキャッチ / カード表示 / タグ展開 / 前後ナビ）
  - `css/films.css` / `css/films-deck.css` — Films 一覧・評価分布と Fan-Stack Deck ビュー専用スタイル
  - `css/gallery-3d.css` — Gallery 3D モメンタムカルーセル専用スタイル
  - `css/world.css` — World（Visionaries リキッドガラスリング）専用スタイル
  - `css/contact.css` — Contact フォーム強化 & Orbital Rhythm ミニゲーム専用スタイル
  - `css/links.css` — Links グリッド・ブランドグロー・QR モーダル専用スタイル
  - `css/movie.css` — Movie 埋め込みシアター＆動画アーカイブ専用スタイル
  - `css/about.css` — About ページ（Profile / FinalFantasy XIV / VRChat ショーケース・立ち絵ライトボックス）専用スタイル
- `data.js` — プロフィール、SNS・配信リンク、Works、Note 記事、Films、Music、Movie、Gallery、World の設定データ
- `js/` — 機能別に分割したフロントエンドスクリプト（各ページで必要なモジュールのみ読み込み）
  - `js/core.js` — 共通ユーティリティ（`prefersReducedMotion`・`createModalController`・`isModalOpen` 等）・`window.SONIDO` 名前空間・ヘッダー/フッター描画・モバイルドロワー・`Ctrl+K` コマンドパレット・画像エラーフォールバック・SW 更新通知・磁気ホバー
  - `js/membrane.js` — 50×30 コズミック時空メッシュヒーロー & サブページ軽量背景 Canvas
  - `js/home-common.js` — Music プレイリスト・Links（QR モーダル／コピー）・Recent Updates・ホーム World プレビュー・6 タブ切替
  - `js/about.js` — About ページ（Profile / FinalFantasy XIV / VRChat タブ切替・データ駆動アバターショーケース・立ち絵ライトボックス・パララックス）
  - `js/works.js` — GitHub リポジトリ一覧・詳細モーダル・言語バー・検索・ソート
  - `js/films.js` / `js/films-deck.js` — Letterboxd 映画ログ一覧＆評価分布と Fan-Stack Deck コントローラー
  - `js/gallery.js` / `js/gallery-3d.js` — ギャラリー一覧＆ライトボックスと 3D モメンタムカルーセル
  - `js/notes.js` — Note 記事（List-Detail / Cards・検索ハイライト・タグ展開・パーマリンク）
  - `js/movie.js` — YouTube（`@sonido333`）動画シアター埋め込み再生・カテゴリフィルタ・検索・URL クエリ同期
  - `js/contact.js` / `js/orbital-game.js` — お問い合わせフォームと Orbital Rhythm ミニゲーム
- `manifest.webmanifest` — PWA / ホーム画面追加用の Web App Manifest
- `sw.js` — `data.js` 向け `no-cache`（ETag 再検証・2000ms タイムアウト）Network-First ＋ その他アセット向け Stale-While-Revalidate 方式の高速キャッシュ & オフラインフォールバック用 Service Worker
- `assets/icon.svg` / `assets/icon-mark.svg` — Sound Wave × "S" モノグラムのサイトアイコン（ファビコン用・ヘッダー透過マーク用）
- `assets/ogp.png` — SNS シェア用の 1200×630 OGP 画像
- `assets/readme/` — `README.md` 掲載用のスクリーンショット画像（WebP）
- `assets/letterboxd/` — Letterboxd エクスポート CSV（`ratings.csv` / `diary.csv` / `reviews.csv`）を配置するフォルダ
- `assets/screenshots/ff14/` — Final Fantasy XIV のスクリーンショット画像を配置するフォルダ
- `assets/screenshots/vrchat/` — VRChat のスクリーンショット画像を配置するフォルダ
- `assets/screenshots/bns/` — Blade & Soul のスクリーンショット画像を配置するフォルダ
- `assets/photos/` — リアルで撮影した写真を配置するフォルダ
- `assets/art/` — 描いてもらったイラスト・ファンアートを配置するフォルダ
- `assets/worlds/` — `world.html`（Visionaries リキッドガラスリング）に表示する画像を配置するフォルダ（任意の `worlds.json` でタイトル・キャプション・フォーカス位置の個別指定も可能）
- `assets/thumbs/` — ギャラリー一覧表示用の軽量サムネイル（幅 640px WebP）を格納するフォルダ
- `assets/ogp/` — 各サブページ専用の 1200×630 OGP 画像（`scripts/generate-ogp.mjs` で自動生成）
- `scripts/dev-server.mjs` / `scripts/studio/` / `scripts/uploader-ui.html` / `scripts/studio.css` / `scripts/studio-uploader.js` / `scripts/studio-cms.js` / `start-uploader.bat` — ローカルプレビューサーバー＆`127.0.0.1` 限定の Local Studio（最近の SS ピッカー・ドラッグ＆ドロップ・`Ctrl+V`・トリミング＆回転・公開済み管理＆Art/World メタデータ事後編集・About（Profile / FF14 / VRChat・立ち絵 D&D 追加＆並び替え/削除管理含む） / Links / Music / Films / Movie の CMS 直接編集・保存時自動 SW キャッシュ更新・ワンクリック全同期＆Push・サーバー終了対応）
- `scripts/generate-ogp.mjs` — `data.js` の件数とページごとのテーマカラーから 1200×630 のページ別 OGP 画像を一括生成するスクリプト
- `scripts/optimize-images.mjs` — `ffmpeg` を用いて画像を WebP（最大幅 1920px）＋一覧用サムネイル（幅 640px）へ自動最適化するスクリプト
- `scripts/sync-content.mjs` / `scripts/sync/` — GitHub・Note・Letterboxd・YouTube・Spotify・ローカル画像スキャン・RSS/Sitemap/SW キャッシュ自動バンプを責務別モジュール（`common` / `github` / `notes` / `letterboxd` / `media` / `youtube-music` / `outputs`）で統合実行する同期スクリプト
- `.github/workflows/ci.yml` — プッシュ／PR 時および毎週日曜 JST 07:00 に JS 構文チェック・HTML/CSS 品質検証・外部リンク切れチェックを自動実行する CI ワークフロー
- `.github/workflows/sync-content.yml` — 毎日 JST 06:00・画像追加プッシュ時・手動実行で WebP 最適化＆サムネイル生成・`data.js` 同期・`check-site.mjs` による整合性検証を自動実行・コミットする GitHub Actions ワークフロー
- `.github/workflows/deploy-pages.yml` — `main` プッシュおよび自動同期完了時に GitHub Pages へ自動デプロイするワークフロー
- `worker/src/index.js` / `worker/wrangler.jsonc` — Contact フォームの送信を Discord Webhook へ安全に中継する Cloudflare Worker（`GET /health` 死活監視・シークレット隠蔽・CORS 制限・ハニーポット・IP レート制限・任意 Cloudflare Turnstile 検証付き）

## GitHub Pin・Note 記事・Letterboxd・画像の自動同期

`.github/workflows/sync-content.yml` により、**毎日 JST 06:00** および `assets/screenshots/`・`assets/photos/`・`assets/art/` への画像プッシュ時に自動で WebP 最適化・サムネイル生成・各種外部データ同期を実行し、変更があれば自動コミットします。

- **GitHub から手動で今すぐ同期する**: リポジトリの **Actions > Sync GitHub Pins, Note, Letterboxd, and Images > Run workflow** をクリック
- **ローカルで同期を実行する**:

```powershell
node scripts/sync-content.mjs
```

## コンテンツの編集・スクリーンショット追加方法

### Contact フォーム（Discord Webhook 連携）のセットアップ

Discord Webhook URL をブラウザ側へ露出させないため、`worker/` の Cloudflare Worker を経由して送信します。

1. `worker/` ディレクトリで Cloudflare へログインし、シークレットに Discord Webhook URL を登録します。
   ```powershell
   cd worker
   npx wrangler login
   npx wrangler secret put DISCORD_WEBHOOK_URL
   ```
2. Worker をデプロイします。
   ```powershell
   npx wrangler deploy
   ```
3. 発行された Worker URL（例: `https://sonido-contact-webhook.<subdomain>.workers.dev`）を `data.js` の `site.contactEndpoint` に設定してプッシュすると、専用ページ（`contact.html`）から Discord へ直接届くようになります。

### アクセス解析（Cloudflare Web Analytics）のセットアップ

1. Cloudflare ダッシュボードで **Analytics & Logs > Web Analytics > サイトを追加** を開き、ホスト名に `son1do.github.io` を登録します。
2. 発行されたスニペット内の `token`（32 文字の英数字）を `data.js` の `site.cloudflareAnalyticsToken` に設定してプッシュすると、全ページで自動的にアクセス計測が開始されます（ローカル環境 `localhost` / `127.0.0.1` は自動除外）。

### 画像・プロフィールデータの追加

1. `platforms` / `site` は `data.js` を編集してください。
2. **ローカル専用 Gallery アップローダー（おすすめ）**: `start-uploader.bat` をダブルクリック（または `node scripts/dev-server.mjs` 起動後に `http://127.0.0.1:8080/__upload` を開く）すると、以下がブラウザ上で完結します（`127.0.0.1` 限定、本番非公開）。
   - **最近の SS ピッカー**: PC の VRChat / FF14 / BnS 標準スクリーンショットフォルダから最近の画像を自動スキャン（期間フィルタ・ファイル名検索・「さらに読み込む」・拡大プレビュー＆`←/→/Space` 高速セレクト・簡易トリミング＆90°回転対応）。選んで 1 クリックでコピー → WebP 最適化（容量削減サマリー＋完了チャイム音） → `data.js` 同期 → 整合性検証 → `git commit & push` をリアルタイム 5 ステップ進捗表示付きで自動実行。
   - **ドラッグ＆ドロップ / `Ctrl+V` 貼り付け**: 任意の画像ドロップまたはクリップボード貼り付け（重複警告・Art 作者名 / World タイトル＆キャプション入力対応）。
   - **公開済み管理・CMS 編集・診断・全同期・サーバー停止**: 公開中画像の削除・カテゴリ移動・Art / World メタデータの事後編集に加え、**About / Site・Links / Music・Films / Movie** の各コンテンツ編集（ドラッグ＆ドロップ並び替え・ライブミニプレビュー・LCS 行差分プレビュー・未保存変更ガード・ローカル保存／Git Push 公開＋整合性チェック＆自動ロールバック）、**Films / Movie / Note / Music 個別同期**・全体同期・**サイト診断（リンク切れ検査）＆OGP 再生成**、ローカルサーバー終了ボタンに対応。
3. 手動で配置する場合は、ゲームスクショを `assets/screenshots/ff14/`・`assets/screenshots/vrchat/`・`assets/screenshots/bns/` へ、リアル写真を `assets/photos/` へ、イラストを `assets/art/` へ入れ、以下を実行します。

```powershell
node scripts/optimize-images.mjs
node scripts/sync-content.mjs
```

## ローカルでの確認方法

```powershell
node scripts/dev-server.mjs
```

起動後、ブラウザで `http://127.0.0.1:8080/index.html`（およびローカル管理画面 `http://127.0.0.1:8080/__upload`）を開きます。  
VS Code 内の組み込みブラウザで自動起動する場合は、初回のみ `Ctrl+Shift+P` → **`Tasks: Manage Automatic Tasks`** → **`Allow Automatic Tasks`** を許可しておくと、次回以降フォルダを開くだけでサーバー起動＋プレビューと Gallery Uploader が Simple Browser で自動で開きます。

## 公開方法（GitHub Pages）

1. このリポジトリを GitHub の `main` ブランチへプッシュします。
2. リポジトリの **Settings > Pages** を開き、**Source** に `GitHub Actions` を選択します。
3. `.github/workflows/deploy-pages.yml` が自動で走り、`https://son1do.github.io/Acuerdo/` に公開されます（毎日の自動同期完了後も自動で再デプロイされます）。
