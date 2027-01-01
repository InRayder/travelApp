# 專案規則（給 Claude 與協作者）

阿琵出發：Vue 3 `<script setup>` + Pinia + Tailwind 的旅遊規劃 PWA。

## 每個改功能的 PR 都要做

1. **使用說明**：使用者看得到的功能有新增、修改、移除（入口、按鈕名稱、步驟、限制、AI 次數、權限、要不要有旅伴），同一個 PR 更新 `src/data/helpContent.ts`。
   - 每一項寫清楚：入口 `where`、做什麼 `what`、步驟 `steps`、注意事項 `notes`、AI 次數 `ai`、標籤 `tags`（`ai` 用到 AI、`companions` 有旅伴才出現、`login` 需要登入、`edit` 需要編輯權限、`setup` 需要管理者設定）。
   - 新增頁面（router）要加一個有 `route` 的章節，否則 `helpContent` 測試會失敗。
   - 移除的功能要從說明裡拿掉。
   - 有配圖的功能（`src/data/helpShots.json` 裡的 id）改了畫面、按鈕名稱或步驟，用 `scripts/help-shots.cjs` 重拍那一項，看過圖再提交。
2. **版號和 CHANGELOG.md**：每個使用者看得到的 PR 都有自己的版號，不放 Unreleased。
   - 新功能、修正都加最後一碼（0.17.9 → 0.17.10）。只改文件、測試、工具的 PR 不用加。
   - 改 `package.json` 和 `package-lock.json`（`npm version <新版號> --no-git-tag-version`），CHANGELOG 最上面加 `## [新版號] - 日期`，用一般使用者看得懂的話寫。
   - 同時有好幾個 PR 時，先合併的先拿號碼。合併前把 main 併進來，版號改成 main 現在的下一號，日期改成合併那天。
   - PR 標題最後寫版號，例如「回收桶（v0.17.7）」。
3. **firestore.rules / storage.rules**：有改的話在 PR 說明與 CHANGELOG 寫「需要重新發布」。
4. 跑 `npm test` 和 `npm run typecheck`。

## 升版

- 平常只加最後一碼，見上面。一整批功能做完、repo 擁有者說要發布大版本時，才加中間那碼（0.17.x → 0.18.0），CHANGELOG 用一句話寫這版的主題。
- major.minor 變了時，對照 CHANGELOG 把 `src/data/helpContent.ts` 整份對過一次，再把 `HELP_REVIEWED_FOR` 改成新版號（沒改測試會失敗）。
- major.minor 變了時，也看一次開場影片（`src/components/intro/scenes.ts`）：演到的功能有沒有改名、改樣子或拿掉，有沒有值得放進去的新功能。順序在 `films.ts`，總長 110 秒，不要超過 2 分鐘。順序或長度變了，`scripts/intro-music.py` 的 `SEQ`、`FORM` 要一起改，重新產生配樂。「推薦給朋友」的三支分享影片（`public/share-film/`）也看一次，重做方法在 `docs/features/00-onboarding.md`。小版本不用管影片。

## 寫作

- 介面文字、說明、CHANGELOG、PR 都用台灣繁體中文，口語、短句。
- 只有真的會呼叫 AI 的按鈕才用魔杖圖示（`fa-wand-magic-sparkles`）。
