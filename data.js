/**
 * Sonido ホームページ設定ファイル
 * URLやプロフィール、Noteの記事一覧はこのファイルを編集するだけで更新できます。
 */
window.SONIDO_DATA = {
  site: {
    name: "Sonido",
    subtitle: "音楽のリズムとコードの設計、日々の発見をひとつの場所に。",
    about:
      "音楽を聴きながらソフトウェア開発やデザインを楽しんでいます。日々の気づきはXへ、作ったコードはGitHubへ、考えや制作記録はNoteへまとめています。",
    copyright: "© 2026 Sonido",
  },

  /**
   * 主要プラットフォームのリンク（X / GitHub / Note）
   * 実際のアカウントURLとハンドル名に書き換えてください。
   */
  platforms: [
    {
      id: "x",
      name: "X",
      handle: "@sonido",
      description: "日々の気づきや好きな音楽、開発の進捗を発信しています。",
      url: "https://x.com/your_handle",
    },
    {
      id: "github",
      name: "GitHub",
      handle: "github.com/sonido",
      description: "個人開発のアプリや実験的なリポジトリを公開しています。",
      url: "https://github.com/your_username",
    },
    {
      id: "note",
      name: "Note",
      handle: "note.com/sonido",
      description: "制作の裏側や技術メモ、思考の整理を記事にまとめています。",
      url: "https://note.com/your_id",
    },
  ],

  /**
   * Noteの記事一覧
   * 記事を増やしたい場合は配列の先頭にオブジェクトを追加してください。
   */
  notes: [
    {
      title: "Glassmorphismと音波アニメーションで個人サイトを作った話",
      date: "2026.12.20",
      summary:
        "Atmospheric Glassの透明感と、音楽の波形をイメージした動く背景を軽量なCanvasで実装した記録です。色の重ね方や視認性の調整ポイントをまとめました。",
      url: "https://note.com/your_id/n/sample_article_01",
    },
    {
      title: "作業用プレイリストと開発環境の心地よい関係",
      date: "2026.12.08",
      summary:
        "集中したいとき・アイデアを広げたいときに聴いている音楽の選び方と、日々のコーディングを快適にする小さな工夫について書いています。",
      url: "https://note.com/your_id/n/sample_article_02",
    },
    {
      title: "新しい技術に触れるときの学び方とメモの残し方",
      date: "2026.11.24",
      summary:
        "ドキュメントを読むだけでなく、小さく動かしながらアウトプットに繋げる習慣づくりと、Noteに記事を書き続けるコツを整理しました。",
      url: "https://note.com/your_id/n/sample_article_03",
    },
    {
      title: "Sonidoとしての発信をはじめます",
      date: "2026.11.10",
      summary:
        "これからX・GitHub・Noteでどんなことを書いていくか、テーマと活動スタンスの自己紹介記事です。",
      url: "https://note.com/your_id/n/sample_article_04",
    },
  ],
};
