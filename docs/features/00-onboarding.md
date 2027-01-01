# 第一次打開、開場影片 (Onboarding)

## 第一次打開

先試用，再排自己的，排好才問要不要登入。

1. **第一個畫面**：窗外飛機輪流起飛降落，上面是翻頁班表（8 秒一輪，兩邊同一個時間）。三個選項「看今天」「記一筆」「一起玩」，下面兩顆「逛範例行程」（直接打開行程頁第 1 天）和「排我的行程」，影片是下面的小連結。
   - 只給手上只有原封不動範例的人。已經加入朋友的行程、拿了離線版、登入拿回行程的，直接進 App，之後也不會出現；點朋友的連結進來卻按「先不要」，才會看到。
   - 看完影片回來，標題換成「換你了，先試哪一個？」。
   - 「已經有行程了」（`HaveTrip.vue`）：貼朋友的連結，或用 Google 登入拿回行程。沒設定雲端時不顯示。
2. **馬上試**：直接進範例行程的那個功能。「看今天」假裝是第一天 11:35；「一起玩」直接發一局「一個臥底」，不存。頁首下面有一條「試別的／這是範例行程＋一句提示／換成我的」。按「試別的」或手機的返回鍵退回來，會再打開第一個畫面，試過的標「試過了」。
3. **換成我的**：到 `/plan`。
4. **排好才問**：第一趟自己的行程有站了、回到行程頁，問加到主畫面和登入找旅伴，只問一次。瀏覽器的安裝提示在這之前都先不跳。

- 選了一個才算看過（`localStorage` 的 `has_seen_onboarding_v1`，沿用舊記號，舊用戶不會看到）。
- 試用中記在 `easy_trip_first_v1`（範例是哪一趟、什麼時候開始），問完就刪掉。
- 範例記在行程清單的 `example`，改內容、改名、換日期、上傳都留著；複製出來的沒有，匯入備份整趟換掉也拿掉。有自己的行程之後再打開範例，那一條變成「試別的／這是範例行程，想拿來用，先複製／複製一份」。這時按「試別的」也會回第一個畫面（`firstRun.again`，不存），「已經有行程了」換成「回我的行程」。
- 範例（`isExample`）不列入護照、圖鑑、下一趟，也不提醒上傳；已經上傳到雲端的照一般行程算。以前就在、已經改過的範例不補標。
- 從邀請、行程、頁面連結或 `/connect` 打開不出現。
- 減少動態效果：畫面停在飛機剛離地那一刻。矮的手機班表剩兩排。橫的畫面機場在左、選項在右。

## 開場影片

吉祥物阿琵帶路，23 幕 110 秒，從出發前看到回家後。

- 第一次從第一個畫面的「先看影片」打開，按下去直接播，看完或略過回到第一個畫面。
- 重看：使用說明最上面，或「設定 → 備份與資料」。封面是登機證，瀏覽器要有人按過才能出聲，所以按「出發」才播；也可以「靜音看」。看完直接關掉。
- 上面 23 格進度，隨時可以開關聲音、略過。切到別的 App 會暫停，回來接著播。停在最後一幕，按「開始我的旅程」。
- 手機開了「減少動態效果」：沒有音樂，改成 23 張圖自己翻。

## 23 幕

總長 110 秒，不要超過 2 分鐘。誰先誰後在 `films.ts`。

| 開始 | 長度 | 演什麼 |
| --- | --- | --- |
| 0 | 4 | 想去的地方都散在截圖裡 |
| 4 | 4 | 阿琵出發，揪朋友一起走一趟 |
| 8 | 4 | 回答 5 題，AI 排好整趟 |
| 12 | 4 | 跟 Claude 聊聊也能排好，看過、按「建立行程」才會有 |
| 16 | 4 | 大家投票；兩個人同時改會合在一起 |
| 20 | 6 | 交通接好、周遊券划不划算 |
| 26 | 4 | 出發前提醒、入境日本要填的整理好（新） |
| 30 | 4 | 印一張 A4 折成口袋書 |
| 34 | 4 | 今天頁看下一站、按「到了」、抽晚餐 |
| 38 | 4 | 明天下雨，跟室內的對調（新） |
| 42 | 4 | 在 LINE 約集合，也能問末班車 |
| 46 | 4 | 行李放哪一格、車停哪（新） |
| 50 | 8 | 拍菜單、記帳平分 |
| 58 | 4 | 給司機、店員看的字卡（新） |
| 62 | 4 | 日本退稅新制（新） |
| 66 | 6 | 祕密行動：拆信、找臥底 |
| 72 | 6 | 長篇劇本殺：六章、海報（新） |
| 78 | 4 | 九個小遊戲、敲蛋（新） |
| 82 | 6 | 旅行手札 |
| 88 | 6 | 旅程回顧：足跡地圖、數字（新） |
| 94 | 6 | 貼紙、外框、阿琵換裝 |
| 100 | 6 | 年度回顧（新） |
| 106 | 4 | 換你出發 |

## 分享影片（推薦給朋友）

`/recommend` 勾朋友在乎的事，從三支挑一支傳出去。勾的事和影片的對應在 `src/data/shareFilms.ts`。

| 影片 | 長度 | 講什麼 |
| --- | --- | --- |
| `trip` 跟朋友出國的 7 個雷 | 40 秒 | 通用：投票、下一站、分帳、菜單、雨天、集合、退稅 |
| `play` 旅途中更好玩 | 48 秒 | 照表走很無聊 → 下一站、抽籤、臥底、劇本殺、小遊戲、昨天的旅人、約集合 |
| `memory` 回家以後還在 | 42 秒 | 照片躺在手機裡 → 旅程回顧、計畫和實際、手札、貼紙、年度回顧 |

- 每一幕只有一句重點：第一行小字、第二行大字加螢光筆。最後一幕是 QR Code。
- 成品在 `public/share-film/`（直式、橫式 1080p，加封面），不會預先下載到裝置上。
- `play`、`memory` 的場景在 `scripts/share-films/scenes.ts`，大多直接用開場影片的插圖。重做：
  ```
  npx vite --port 5199
  # 先裝 apt install fluidsynth musescore-general-soundfont-small；pip install mido numpy
  python3 scripts/share-films/music.py /tmp/play.wav play      # 或 memory、trip
  node scripts/share-films/render.cjs play portrait /tmp/play.wav public/share-film/play-portrait.mp4
  ```
- `trip` 是另外做好的成品，原始檔在專案檔案的 `apei-film/`，這裡只有壓小的版本。配樂一樣由 `music.py` 產生（128 BPM）。
- 三支配樂共用同一首「阿琵主題曲」，只換編曲。樂器聲音來自 MuseScore General 音色庫（MIT 授權，可商用）。幕的順序或長度改了，`SEQ`、`FORM` 要一起改；和弦照 4、8 小節一句走，不要跟著換幕切。
- 音效由 `scripts/share-films/sfx.py` 疊在配樂上，時間表也在那裡，幕的順序或長度改了要一起改。聲音用 [Earshot](https://github.com/Leonxlnx/earshot)（MIT，做出來的聲音可商用）產生，蓋章那聲是 freesound 448474（CC0）。用法：`EARSHOT=earshot指令的路徑 python3 scripts/share-films/sfx.py 配樂.wav 成品.wav play`。上面 `render.cjs` 用的 wav 要換成這個成品。PyPI 上同名的 earshot 是別的專案，要從 GitHub 裝。
- 只換配樂或音效，不用重拍畫面：`ffmpeg -i 影片.mp4 -i 新成品.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 160k -t 秒數 -movflags +faststart 新影片.mp4`，結尾加 1 秒淡出。

## 帶我走一圈

從使用說明最上面或「設定 → 備份與資料」打開，不會自己跳出來。阿琵在真的畫面上圈出按鈕，自動換頁。24 步分三段：排行程、出門用、收集，說明卡上面可以直接跳段。

- 圈起來的地方只會往下一步，不會真的按到下面的按鈕。
- 步驟寫在 `src/components/tour/steps.ts`，用元件上的 `data-tour` 找位置。**改版面時別把 `data-tour` 弄丟**；找不到的步驟會自動略過。`tap` 只能放切分頁的按鈕，不能放會改資料的。
- 圖鑑在導覽中一律顯示範例，也不會把「新」貼紙算成看過；手札在導覽中只是看看，不會幫忙存一本。

## 愚人節影片

4 月 1 日（看裝置時間）打開 App 時，封面假裝改版成 RPG，播 62 秒的日式 RPG 短片（組隊、古地圖排路線、森林遇敵、泡湯補滿、魔王城決戰），最後說明「App 沒有改版」。按略過也會看到這句。

- 一年一次，年份記在 `localStorage` 的 `easy_trip_fools_year_v1`。
- 只有直接打開首頁才播。第一次的開場影片、「帶我走一圈」、旅途中、離線、減少動態效果都不播，條件在 `src/utils/fools.ts`。
- **彩蛋**：連點版本號 10 次（每次間隔 1.5 秒內），任何一天都會播，結尾換成「被你找到了！」，不算看過。版本號在設定清單最下面和使用說明最上面（`src/components/fools/VersionTag.vue`）。
- **說明先藏著**：看過影片（4/1 或彩蛋）的裝置，使用說明才列出這一項（`helpContent.ts` 的 `secret`，記在 `easy_trip_fools_found_v1`）。CHANGELOG 也不寫怎麼找。
- **先看**：網址加 `?fools=1`，任何一天都能看，不算看過。
- 影片在 `public/fools/`（直式、橫式各一支，720p），不會預先下載到裝置上。

## 程式

| 檔案 | 做什麼 |
| --- | --- |
| `src/components/intro/FirstScreen.vue`、`first.css` | 第一個畫面的選項和版面 |
| `src/components/intro/airport.ts` | 機場的圖、飛機的動作、翻頁班表 |
| `src/services/firstRun.ts` | 試用中的狀態、什麼時候標示範例、什麼時候問 |
| `src/components/intro/ReadySheet.vue` | 「行程排好了」 |
| `src/components/intro/films.ts` | 每支影片由哪幾幕、照什麼順序組成 |
| `src/components/intro/scenes.ts`、`scenesMore.ts` | 每一幕的文字、插圖、動作，還有封面的圖 |
| `src/components/intro/kit.ts` | 畫插圖和做動作的共用零件 |
| `src/components/intro/film.ts` | 把每一幕排進畫面，照時間播（Web Animations） |
| `src/components/intro/IntroFilm.vue` | 第一個畫面或登機證封面、播放控制、音樂 |
| `src/components/tour/TourGuide.vue` | 操作導覽：換頁、圈出按鈕、說明卡 |
| `src/components/tour/place.ts` | 說明卡放哪裡才不會蓋到圈起來的地方 |
| `src/components/intro/intro.css` | 版面。用容器單位，直式和橫式各一套 |
| `src/components/intro/music.ts` | 播配樂。用 Web Audio，跟著畫面的時間走；iPad 不能先靜音啟動再打開聲音 |
| `public/intro/bgm.mp3` | 配樂，由 `scripts/intro-music.py` 合成，沒有用到別人的素材。分享影片用另一首 |

- 整包在第一次打開或重看時才下載；下載不到就直接進 App。
- 配樂 120 BPM，換幕落在小節頭。改順序或時間，`intro-music.py` 的 `SEQ`、`CHORDS` 要一起改：
  `python3 scripts/intro-music.py bgm.wav city && ffmpeg -i bgm.wav -t 111.5 -b:a 128k public/intro/bgm.mp3`
- 功能改名或拿掉時，記得看 `scenes.ts`、`scenesMore.ts` 裡有沒有演到。
