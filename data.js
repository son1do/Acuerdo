/**
 * Sonido ホームページ設定ファイル
 * URLやプロフィール、Noteの記事一覧はこのファイルを編集するだけで更新できます。
 */
window.SONIDO_DATA = {
  site: {
    name: "Sonido",
    subtitle: "コード、デザイン、日々の発見を記録するパーソナルハブ。",
    about:
      "Sonidoとして、ソフトウェア開発やデザイン、日々の試行錯誤を発信しています。制作したツールやコードはGitHubへ、考えや学びはNoteへ、日々のちょっとした気づきはXへまとめています。",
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
      description: "日々の気づきや開発中の進捗をリアルタイムに発信しています。",
      url: "https://x.com/your_handle",
    },
    {
      id: "github",
      name: "GitHub",
      handle: "github.com/sonido",
      description: "個人開発のアプリ、スクリプト、実験的なリポジトリを公開しています。",
      url: "https://github.com/your_username",
    },
    {
      id: "note",
      name: "Note",
      handle: "note.com/sonido",
      description: "制作の裏側や技術メモ、思考の整理を記事としてまとめています。",
      url: "https://note.com/your_id",
    },
  ],

  /**
   * Noteの記事一覧
   * 記事を増やしたい場合は配列の先頭にオブジェクトを追加してください。
   */
  notes: [
    {
      title: "Glassmorphismで透明感のある個人サイトを作った話",
      date: "2026.12.20",
      summary:
        "ぼかしと光の屈折を意識したデザイン設計と、軽量な動く背景の実装ポイントをまとめました。",
      url: "https://note.com/your_id/n/sample_article_01",
    },
    {
      title: "日々の作業を少しだけ快適にする小さなツール開発",
      date: "2026.12.08",
      summary:
        "自分が毎日使うワークフローを見直し、シンプルなスクリプトで自動化した記録です。",
      url: "https://note.com/your_id/n/sample_article_02",
    },
    {
      title: "新しい技術に触れるときの学び方とメモの残し方",
      date: "2026.11.24",
      summary:
        "ドキュメントを読むだけでなく、小さく動かしながらアウトプットに繋げる工夫について。",
      url: "https://note.com/your_id/n/sample_article_03",
    },
    {
      title: "Sonidoとしての発信をはじめます",
      date: "2026.11.10",
      summary:
        "これからX・GitHub・Noteでどんなことを書いていくか、テーマとスタンスの紹介です。",
      url: "https://note.com/your_id/n/sample_article_04",
    },
  ],
};
