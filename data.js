/**
 * Sonido ホームページ設定ファイル
 * URLやプロフィール、Noteの記事一覧はこのファイルを編集するだけで更新できます。
 */
window.SONIDO_DATA = {
  site: {
    name: "Sonido",
    subtitle: "音楽のリズムとコードの設計、日々の発見をひとつの場所に。",
    about:
      "音楽を聴きながらソフトウェア開発やデザイン、VRChatや配信を楽しんでいます。日々の発信はXやBlueskyへ、コードはGitHubへ、記事はNoteへまとめています。",
    copyright: "© 2026 Sonido",
  },

  /**
   * 主要プラットフォームのリンク
   */
  platforms: [
    {
      id: "x",
      name: "X",
      handle: "@mkt_sonido",
      description: "メインアカウント。日々の気づきや開発・音楽について。",
      url: "https://x.com/mkt_sonido",
    },
    {
      id: "x",
      name: "X (VRC)",
      handle: "@sonido_vrc",
      description: "VRChat関連の活動や記録を発信しています。",
      url: "https://x.com/sonido_vrc",
    },
    {
      id: "github",
      name: "GitHub",
      handle: "github.com/son1do",
      description: "個人開発のアプリやリポジトリを公開しています。",
      url: "https://github.com/son1do",
    },
    {
      id: "note",
      name: "Note",
      handle: "note.com/sonido3",
      description: "制作の裏側や技術メモ、思考の整理を記事にしています。",
      url: "https://note.com/sonido3",
    },
    {
      id: "bluesky",
      name: "Bluesky",
      handle: "@sonido3.bsky.social",
      description: "日々のつぶやきやちょっとした発見を投稿しています。",
      url: "https://bsky.app/profile/sonido3.bsky.social",
    },
    {
      id: "youtube",
      name: "YouTube",
      handle: "Sonido Channel",
      description: "動画やアーカイブを公開しています。",
      url: "https://www.youtube.com/channel/UCO-IT09I8v0uWT8fhXIvDpw",
    },
    {
      id: "twitch",
      name: "Twitch",
      handle: "twitch.tv/mkt_sonido",
      description: "ライブ配信を行っています。",
      url: "https://www.twitch.tv/mkt_sonido",
    },
  ],

  /**
   * Works（制作物ピックアップ）
   * 公開したアプリやリポジトリを自由に追加・書き換えできます。
   */
  works: [
    {
      title: "Sonido Homepage",
      category: "Web",
      stack: "HTML · CSS · Canvas",
      description:
        "Atmospheric Glassと音波アニメーションを組み合わせた個人ホームページ。",
      url: "https://github.com/son1do/SonidoHomepage",
    },
    {
      title: "Audio Ambient Visualizer",
      category: "Music",
      stack: "JavaScript · Web Audio",
      description:
        "音のリズムや周波数に合わせて背景の波形が揺らぐ実験プロジェクト。",
      url: "https://github.com/son1do",
    },
    {
      title: "VRC Helper Tools",
      category: "VRChat",
      stack: "Python · Utility",
      description:
        "VRChatでの活動や記録整理を少しだけ楽にするための個人用ツール集。",
      url: "https://github.com/son1do",
    },
    {
      title: "Dev Workflow Scripts",
      category: "Automation",
      stack: "Node.js · CLI",
      description:
        "日々の開発環境セットアップや定型作業を自動化する軽量スクリプト。",
      url: "https://github.com/son1do",
    },
  ],

  /**
   * Noteの記事一覧
   * 記事URLが決まったら配列の各オブジェクトを書き換えてください。
   */
  notes: [
    {
      title: "Glassmorphismと音波アニメーションで個人サイトを作った話",
      date: "2026.12.20",
      summary:
        "Atmospheric Glassの透明感と、音楽の波形をイメージした動く背景を軽量なCanvasで実装した記録です。色の重ね方や視認性の調整ポイントをまとめました。",
      url: "https://note.com/sonido3",
    },
    {
      title: "作業用プレイリストと開発環境の心地よい関係",
      date: "2026.12.08",
      summary:
        "集中したいとき・アイデアを広げたいときに聴いている音楽の選び方と、日々のコーディングを快適にする小さな工夫について書いています。",
      url: "https://note.com/sonido3",
    },
    {
      title: "新しい技術に触れるときの学び方とメモの残し方",
      date: "2026.11.24",
      summary:
        "ドキュメントを読むだけでなく、小さく動かしながらアウトプットに繋げる習慣づくりと、Noteに記事を書き続けるコツを整理しました。",
      url: "https://note.com/sonido3",
    },
    {
      title: "Sonidoとしての発信をはじめます",
      date: "2026.11.10",
      summary:
        "これからX・GitHub・Note・配信などでどんなことを発信していくか、テーマと活動スタンスの自己紹介記事です。",
      url: "https://note.com/sonido3",
    },
  ],
};
