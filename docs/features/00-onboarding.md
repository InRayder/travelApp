# 開場影片 (Intro Film)

第一次打開 App 時播放，取代原本的 6 頁導覽視窗。吉祥物阿琵帶路，10 幕 52 秒。

## 流程

1. **封面**：登機證。瀏覽器要有人按過才能出聲，所以按「出發」才開始播；也可以「靜音看」或「直接進 App」。
2. **影片**：上面 10 格進度，隨時可以開關聲音、略過。切到別的 App 會暫停，回來接著播。
3. **停在最後一幕**，按「開始我的旅程」往下。
4. **出發前三件事**：Google 登入（沒設定 Firebase 時不出現）、加到主畫面、開通 AI。

- 從邀請連結打開不播。開始播就算看過（`localStorage` 的 `has_seen_onboarding_v1`，沿用舊導覽的記號，舊用戶不會突然看到）。
- 重看：使用說明最上面，或「設定 → 備份與資料」。重看時播完直接關掉，不再問三件事。
- 手機開了「減少動態效果」：沒有音樂，改成 10 張圖自己翻。

## 程式

| 檔案 | 做什麼 |
| --- | --- |
| `src/components/intro/scenes.ts` | 10 幕的時間、文字、插圖、動作，還有封面的圖 |
| `src/components/intro/film.ts` | 把每一幕排進畫面，照時間播（Web Animations） |
| `src/components/intro/IntroFilm.vue` | 封面、播放控制、音樂、出發前三件事 |
| `src/components/intro/intro.css` | 版面。用容器單位，直式和橫式各一套 |
| `public/intro/bgm.mp3` | 配樂，由 `scripts/intro-music.py` 合成，沒有用到別人的素材 |

- 整包在第一次打開或重看時才下載；下載不到就直接進 App。
- 配樂 120 BPM，換幕落在小節頭。改每一幕的時間要連配樂一起改：
  `python3 scripts/intro-music.py bgm.wav && ffmpeg -i bgm.wav -t 53.5 -b:a 128k public/intro/bgm.mp3`
- 功能改名或拿掉時，記得看 `scenes.ts` 裡有沒有演到。
