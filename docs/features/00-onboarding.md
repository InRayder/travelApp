# 開場影片 (Intro Film)

第一次打開 App 時播放，取代原本的 6 頁導覽視窗。吉祥物阿琵帶路，13 幕 68 秒。

## 流程

1. **封面**：登機證。瀏覽器要有人按過才能出聲，所以按「出發」才開始播；也可以「靜音看」或「直接進 App」。
2. **影片**：上面 12 格進度，隨時可以開關聲音、略過。切到別的 App 會暫停，回來接著播。
3. **停在最後一幕**，按「開始我的旅程」往下。
4. **出發前三件事**：Google 登入（沒設定 Firebase 時不出現）、加到主畫面、開通 AI。

- 從邀請連結打開不播。開始播就算看過（`localStorage` 的 `has_seen_onboarding_v1`，沿用舊導覽的記號，舊用戶不會突然看到）。
- 重看：使用說明最上面，或「設定 → 備份與資料」。重看時播完直接關掉，不再問三件事。
- 手機開了「減少動態效果」：沒有音樂，改成 13 張圖自己翻。

## 進 App 後：帶我走一圈

影片關掉後（看完、略過、直接進 App 都算），阿琵問要不要走一圈。答應就在真的畫面上圈出按鈕，自動換頁。21 步分三段：排行程、出門用、收集，說明卡上面可以直接跳段。

- 狀態記在 `localStorage` 的 `app_tour_v1`：第一次看影片時變 `pending`，問過就是 `done`。舊用戶沒有這個記號，不會自動出現。
- 影片中途關掉或登入時整頁重新載入，下次打開會接著問。
- 圈起來的地方只會往下一步，不會真的按到下面的按鈕。
- 步驟寫在 `src/components/tour/steps.ts`，用元件上的 `data-tour` 找位置。**改版面時別把 `data-tour` 弄丟**；找不到的步驟會自動略過。`tap` 只能放切分頁的按鈕，不能放會改資料的。
- 圖鑑在導覽中一律顯示範例，也不會把「新」貼紙算成看過；手札在導覽中只是看看，不會幫忙存一本。

## 愚人節影片

4 月 1 日（看裝置時間）打開 App 時，封面假裝改版成 RPG，播 62 秒像素短片，最後說明「App 沒有改版」。按略過也會看到這句。

- 一年一次，年份記在 `localStorage` 的 `easy_trip_fools_year_v1`。
- 只有直接打開首頁才播。第一次的開場影片、「帶我走一圈」、旅途中、離線、減少動態效果都不播，條件在 `src/utils/fools.ts`。
- **彩蛋**：連點版本號 10 次（每次間隔 1.5 秒內），任何一天都會播，結尾換成「被你找到了！」，不算看過。版本號在設定清單最下面和使用說明最上面（`src/components/fools/VersionTag.vue`）。
- **說明先藏著**：看過影片（4/1 或彩蛋）的裝置，使用說明才列出這一項（`helpContent.ts` 的 `secret`，記在 `easy_trip_fools_found_v1`）。CHANGELOG 也不寫怎麼找。
- **先看**：網址加 `?fools=1`，任何一天都能看，不算看過。
- 影片在 `public/fools/`（直式、橫式各一支，720p），不會預先下載到裝置上。

## 程式

| 檔案 | 做什麼 |
| --- | --- |
| `src/components/intro/scenes.ts` | 13 幕的時間、文字、插圖、動作，還有封面的圖 |
| `src/components/intro/film.ts` | 把每一幕排進畫面，照時間播（Web Animations） |
| `src/components/intro/IntroFilm.vue` | 封面、播放控制、音樂、出發前三件事 |
| `src/components/tour/TourGuide.vue` | 操作導覽：換頁、圈出按鈕、說明卡 |
| `src/components/tour/place.ts` | 說明卡放哪裡才不會蓋到圈起來的地方 |
| `src/components/intro/intro.css` | 版面。用容器單位，直式和橫式各一套 |
| `src/components/intro/music.ts` | 播配樂。用 Web Audio，跟著畫面的時間走；iPad 不能先靜音啟動再打開聲音 |
| `public/intro/bgm.mp3` | 配樂，由 `scripts/intro-music.py` 合成，沒有用到別人的素材 |

- 整包在第一次打開或重看時才下載；下載不到就直接進 App。
- 配樂 120 BPM，換幕落在小節頭。改每一幕的時間要連配樂一起改：
  `python3 scripts/intro-music.py bgm.wav city && ffmpeg -i bgm.wav -t 69.5 -b:a 128k public/intro/bgm.mp3`
- 功能改名或拿掉時，記得看 `scenes.ts` 裡有沒有演到。
