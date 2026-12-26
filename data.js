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
   * Works（https://github.com/son1do の Pinned リポジトリ）
   */
  works: [
    {
      title: "MurderMysteryDiscordBot",
      category: "Discord Bot",
      stack: "JavaScript · discord.js",
      description:
        "マーダーミステリーの議論フェーズや密談フェーズの進行をサポートする Discord Bot。",
      url: "https://github.com/son1do/MurderMysteryDiscordBot",
    },
    {
      title: "AIAssistant",
      category: "Discord Bot · AI",
      stack: "TypeScript · Gemini API",
      description:
        "Discord 上で Google Gemini にメンションやスラッシュコマンドで問い合わせできる AI Bot。",
      url: "https://github.com/son1do/AIAssistant",
    },
    {
      title: "SpotifyPlayer",
      category: "Desktop App · Music",
      stack: "TypeScript · Electron · React",
      description:
        "Spotify を聴きながらの作業・ゲームを快適にする小型デスクトップ常駐ミニプレイヤー。",
      url: "https://github.com/son1do/SpotifyPlayer",
    },
    {
      title: "MultiTimeline",
      category: "Desktop App · SNS",
      stack: "TypeScript · Multi-SNS",
      description:
        "X・Bluesky・Threads・Mastodon・Misskey や RSS/Atom に対応したマルチカラムビューア。",
      url: "https://github.com/son1do/MultiTimeline",
    },
  ],

  /**
   * Noteの記事一覧（https://note.com/sonido3 の公開記事）
   * 新しい記事を公開したら配列の先頭に追加してください。
   */
  notes: [
    {
      title:
        "スクショも、写真加工も、AI背景透過も、画面録画も。Windows作業を1本で完結させるアプリ「Snipex」を作りました",
      date: "2026.12.18",
      summary:
        "Windowsでのスクリーンショット撮影、画像編集、AI背景透過、容量圧縮、画面録画までを1本で完結させる自作アプリ「Snipex」の紹介記事です。",
      url: "https://note.com/sonido3/n/nb5d813a46903",
    },
    {
      title:
        "TweetDeck 難民が欲しかった機能を全部詰め込んだ。複数 SNS × 複数アカウント対応ビューア「MultiTimeline」",
      date: "2026.12.15",
      summary:
        "あのマルチカラム体験を今のSNS時代に復活させる、複数SNS・複数アカウント対応ビューア「MultiTimeline」の紹介記事です。",
      url: "https://note.com/sonido3/n/nd3beb126c835",
    },
    {
      title:
        "Spotifyを聴きながら作業・ゲームする人のために、極小＆リッチな常駐ミニプレイヤーを自作した話",
      date: "2026.12.13",
      summary:
        "Spotifyを聴きながら作業やゲームをする人に向けて、コンパクトさとリッチなUIを両立した常駐ミニプレイヤーを自作した記録です。",
      url: "https://note.com/sonido3/n/n7b52522676cd",
    },
  ],
};
