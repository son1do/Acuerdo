/**
 * Sonido ホームページ設定ファイル
 * URLやプロフィール、Noteの記事一覧はこのファイルを編集するだけで更新できます。
 * works・notes・films は GitHub Actions (scripts/sync-content.mjs) により自動同期されます。
 */
window.SONIDO_DATA = {
  "site": {
    "name": "Sonido",
    "subtitle": "音楽のリズムとコードの設計、日々の発見をひとつの場所に。",
    "about": "音楽を聴きながらソフトウェア開発やデザイン、VRChatや配信を楽しんでいます。日々の発信はXやBlueskyへ、コードはGitHubへ、記事はNoteへまとめています。",
    "copyright": "© 2026 Sonido"
  },
  "platforms": [
    {
      "id": "x",
      "name": "X",
      "handle": "@mkt_sonido",
      "description": "メインアカウント。日々の気づきや開発・音楽について。",
      "url": "https://x.com/mkt_sonido"
    },
    {
      "id": "x",
      "name": "X (VRC)",
      "handle": "@sonido_vrc",
      "description": "VRChat関連の活動や記録を発信しています。",
      "url": "https://x.com/sonido_vrc"
    },
    {
      "id": "github",
      "name": "GitHub",
      "handle": "github.com/son1do",
      "description": "個人開発のアプリやリポジトリを公開しています。",
      "url": "https://github.com/son1do"
    },
    {
      "id": "note",
      "name": "Note",
      "handle": "note.com/sonido3",
      "description": "制作の裏側や技術メモ、思考の整理を記事にしています。",
      "url": "https://note.com/sonido3"
    },
    {
      "id": "bluesky",
      "name": "Bluesky",
      "handle": "@sonido3.bsky.social",
      "description": "日々のつぶやきやちょっとした発見を投稿しています。",
      "url": "https://bsky.app/profile/sonido3.bsky.social"
    },
    {
      "id": "youtube",
      "name": "YouTube",
      "handle": "Sonido Channel",
      "description": "動画やアーカイブを公開しています。",
      "url": "https://www.youtube.com/channel/UCO-IT09I8v0uWT8fhXIvDpw"
    },
    {
      "id": "twitch",
      "name": "Twitch",
      "handle": "twitch.tv/mkt_sonido",
      "description": "ライブ配信を行っています。",
      "url": "https://www.twitch.tv/mkt_sonido"
    },
    {
      "id": "letterboxd",
      "name": "Letterboxd",
      "handle": "@Sonido3",
      "description": "観た映画のレビューや評価を記録しています。",
      "url": "https://letterboxd.com/Sonido3/"
    }
  ],
  "works": [
    {
      "title": "AIAssistant",
      "category": "Discord Bot · AI",
      "stack": "TypeScript · Gemini API",
      "description": "Discord 上で Google Gemini にメンションやスラッシュコマンドで問い合わせできる AI Bot。",
      "url": "https://github.com/son1do/AIAssistant"
    },
    {
      "title": "SpotifyPlayer",
      "category": "Desktop App · Music",
      "stack": "TypeScript · Electron · React",
      "description": "Spotify を聴きながらの作業・ゲームを快適にする小型デスクトップ常駐ミニプレイヤー。",
      "url": "https://github.com/son1do/SpotifyPlayer"
    },
    {
      "title": "MultiTimeline",
      "category": "Desktop App · SNS",
      "stack": "TypeScript · Multi-SNS",
      "description": "X・Bluesky・Threads・Mastodon・Misskey や RSS/Atom に対応したマルチカラムビューア。",
      "url": "https://github.com/son1do/MultiTimeline"
    },
    {
      "title": "Snipex",
      "category": "Project",
      "stack": "Python",
      "description": "- 範囲 / UI 要素の自動吸着キャプチャ (Ctrl+Shift+S): Win32 API と UI Automation を併用し、ボタン・パネル・ウィンドウ単位でカーソルを合わせるだけで自動吸着します（Tab / ホイールで親・子階層切替、Space で ON/OFF）。",
      "url": "https://github.com/son1do/Snipex"
    }
  ],
  "notes": [
    {
      "title": "スクショも、写真加工も、AI背景透過も、画面録画も。Windows作業を1本で完結させるアプリ「Snipex」を作りました",
      "date": "2026.12.18",
      "summary": "Windowsでのスクリーンショット撮影、画像編集、AI背景透過、容量圧縮、画面録画までを1本で完結させる自作アプリ「Snipex」の紹介記事です。",
      "url": "https://note.com/sonido3/n/nb5d813a46903"
    },
    {
      "title": "TweetDeck 難民が欲しかった機能を全部詰め込んだ。複数 SNS × 複数アカウント対応ビューア「MultiTimeline」",
      "date": "2026.12.15",
      "summary": "あのマルチカラム体験を今のSNS時代に復活させる、複数SNS・複数アカウント対応ビューア「MultiTimeline」の紹介記事です。",
      "url": "https://note.com/sonido3/n/nd3beb126c835"
    },
    {
      "title": "Spotifyを聴きながら作業・ゲームする人のために、極小＆リッチな常駐ミニプレイヤーを自作した話",
      "date": "2026.12.13",
      "summary": "Spotifyを聴きながら作業やゲームをする人に向けて、コンパクトさとリッチなUIを両立した常駐ミニプレイヤーを自作した記録です。",
      "url": "https://note.com/sonido3/n/n7b52522676cd"
    }
  ],
  "films": [
    {
      "title": "Witch on the Holy Night",
      "year": "2026",
      "rating": "3.0",
      "ratingText": "★★★",
      "watchedDate": "2026.12.01",
      "poster": "https://a.ltrbxd.com/resized/film-poster/8/2/6/0/3/4/826034-witch-on-the-holy-night-0-600-0-900-crop.jpg?v=2ec20c390c",
      "review": "",
      "url": "https://letterboxd.com/sonido3/film/witch-on-the-holy-night/"
    },
    {
      "title": "Ratatouille",
      "year": "2007",
      "rating": "4.0",
      "ratingText": "★★★★",
      "watchedDate": "2026.11.09",
      "poster": "https://a.ltrbxd.com/resized/sm/upload/n8/rl/pc/se/jEiEU8viSb8CIIHcfprVr2V6XDz-0-600-0-900-crop.jpg?v=25e13045f0",
      "review": "料理の才能を秘めたネズミと、料理の才能ゼロの青年が料理界に革命を齎す 約２０年前の映画とは思えない映像のクオリティ...Pixerすごい ネズミがシェフを目指すという突飛な設定でありながらストーリー展開に納得感があり、レミーとリングイニが友情を深めていくところや料理シーンが素晴らしかった 「誰もが優れた芸術家になれるわけではないが、芸術家はどこからでも生まれ得る」料理評論家イーゴのセリフが心に深く響く温かい物語 ディズニーはいいぞ",
      "url": "https://letterboxd.com/sonido3/film/ratatouille/"
    },
    {
      "title": "Until the T-Shirt Dries",
      "year": "2026",
      "rating": "4.0",
      "ratingText": "★★★★",
      "watchedDate": "2026.11.07",
      "poster": "https://a.ltrbxd.com/resized/film-poster/1/6/2/1/3/5/7/1621357-until-the-t-shirt-dries-0-600-0-900-crop.jpg?v=a2a31b4ae3",
      "review": "身近な人に抱く わかりあえなさ を描くヒューマンドラマ 登場人物がそれぞれ抱える秘密、コインランドリーそしてバスの中で何があったのか、少しずつ解き明かされる Silentの監督と同じとのことでドラマ全体の雰囲気が似ていて、余韻を感じるような演出がされている 失踪癖については、身近にも同じように突然消えていった友人がいたので、本人の心理状態とか説明されていて、見てよかったと思った。 家族ってなんなんだろな、人付き合いって難しいな、他人の理解できない部分も受け入れてあげようと思った",
      "url": "https://letterboxd.com/sonido3/film/until-the-t-shirt-dries/"
    },
    {
      "title": "Resident Evil",
      "year": "2026",
      "rating": "4.0",
      "ratingText": "★★★★",
      "watchedDate": "2026.11.07",
      "poster": "https://a.ltrbxd.com/resized/film-poster/1/3/0/2/7/1/7/1302717-untitled-resident-evil-reboot-0-600-0-900-crop.jpg?v=a688bf1bc7",
      "review": "等身大のバイオハザード バイオハザードの主人公といえば、格闘◯銃撃戦◯頭脳◯のイメージがあるが、これは運び屋の一般人 実際にゾンビに遭遇したとしたらこうなるよな～ を映画で良く表現してくれている 事前情報どおりジャンプスケアは多めで、映画館でみてよかったな～と思える作品 終盤まで結末が分からない、没入感高く楽しませてくれる映画",
      "url": "https://letterboxd.com/sonido3/film/resident-evil-2026/"
    }
  ],
  "screenshots": [
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2026.12.24",
      "caption": "",
      "image": "./assets/screenshots/ff14/Gemini_Generated_Image_c6d9e9b96badf8f9.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2026.12.04",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20261204_023328_039.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2026.11.17",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20261117_070858_936.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2026.11.10",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20261110_204823_787.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2026.10.29",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20261029_004519_657.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2026.09.17",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20260917_233445_835.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2026.08.13",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20260813_001034_750.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2026.08.13",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20260813_001541_912.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2026.04.29",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20260429_230440_545.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2026.04.26",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20260426_174310_101.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2026.04.26",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20260426_180141_077.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.12.31",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20251231_210209_137.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.12.20",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-12-20_00-26-28-614_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.12.20",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-12-20_00-28-39-053_OkamiClarity.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.12.19",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-12-19_22-17-28-269_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.12.19",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20251219_222002_220.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.11.26",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20251126_234608_003.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.11.20",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-11-20_00-20-28-469_OkamiClarity.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.11.15",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20251115_021648_734.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.10.28",
      "caption": "",
      "image": "./assets/screenshots/ff14/GjcFAk-bwAAYJeS.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.10.28",
      "caption": "",
      "image": "./assets/screenshots/ff14/GjcFAk4aYAAAuoU.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.10.28",
      "caption": "",
      "image": "./assets/screenshots/ff14/Gmxr7pobwAAGC-T.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.10.28",
      "caption": "",
      "image": "./assets/screenshots/ff14/GrrWxSfX0AANbz6.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.10.28",
      "caption": "",
      "image": "./assets/screenshots/ff14/Gy1QiSgacAAYkun.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.10.28",
      "caption": "",
      "image": "./assets/screenshots/ff14/Gy1QiSgaUAAUrfu.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.10.20",
      "caption": "",
      "image": "./assets/screenshots/ff14/content.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.10.20",
      "caption": "",
      "image": "./assets/screenshots/ff14/content.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.10.07",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20251007_223822_475.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.10.05",
      "caption": "",
      "image": "./assets/screenshots/ff14/GxbADJ8bMAA2WVF.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.10.05",
      "caption": "",
      "image": "./assets/screenshots/ff14/GxbADJEbEAA-u4I.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.10.05",
      "caption": "",
      "image": "./assets/screenshots/ff14/GxbADJhaoAA7yNI.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.08.03",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-08-03_00-30-27-879_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.08.02",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-08-02_22-48-31-536_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.04.28",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-04-28_00-11-12-101_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.04.28",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-04-28_00-11-46-250_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.04.28",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-04-28_00-11-53-416_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.04.28",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-04-28_00-20-18-935_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.04.28",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-04-28_00-20-36-301_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.04.28",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-04-28_00-20-48-729_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.04.21",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-04-21_00-43-02-758_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.04.21",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-04-21_00-43-02-758_Wifi_Style21.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.04.21",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-04-21_00-43-15-368_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.04.21",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-04-21_00-43-26-192_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.04.21",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-04-21_00-43-36-205_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.03.24",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-03-24_00-41-59-694_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2025.03.23",
      "caption": "",
      "image": "./assets/screenshots/ff14/2025-03-23_23-50-45-324_Wifi_Style2.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2022.05.23",
      "caption": "",
      "image": "./assets/screenshots/ff14/2022-05-23_22-50-34-361_Johtos_Studio4.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2022.05.23",
      "caption": "",
      "image": "./assets/screenshots/ff14/2022-05-23_22-52-15-116_GlaceEorzea_a_CoolBloom-1.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2020.02.10",
      "caption": "",
      "image": "./assets/screenshots/ff14/ELqnAh7UwAEM-9z.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2015.09.07",
      "caption": "",
      "image": "./assets/screenshots/ff14/s_ffxiv_20150907_032551.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2015.08.09",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20150809_233335.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2015.03.17",
      "caption": "",
      "image": "./assets/screenshots/ff14/SnapCrab_NoName_2015-3-17_1-26-56_No-00.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2015.01.31",
      "caption": "",
      "image": "./assets/screenshots/ff14/SnapCrab_NoName_2015-1-31_0-56-55_No-00.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2014.12.20",
      "caption": "",
      "image": "./assets/screenshots/ff14/SnapCrab_NoName_2014-12-20_3-29-10_No-00.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2014.11.18",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20141118_044937.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2014.11.18",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20141118_045000.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2014.10.19",
      "caption": "",
      "image": "./assets/screenshots/ff14/SnapCrab_NoName_2014-10-19_1-46-51_No-00.png"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2014.09.10",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20140910_014650.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2014.08.12",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20140812_234528.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2014.06.06",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20140606_014449.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2014.01.21",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20140121_025124.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2014.01.13",
      "caption": "",
      "image": "./assets/screenshots/ff14/ffxiv_20140113_161325.jpg"
    },
    {
      "title": "",
      "game": "Final Fantasy XIV",
      "date": "2013.09.22",
      "caption": "",
      "image": "./assets/screenshots/ff14/s_ffxiv_20130922_150437.jpg"
    }
  ],
  "photos": []
};
