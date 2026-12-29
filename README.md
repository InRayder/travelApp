# 🧳 Easy Trip (旅遊規劃應用)

用 **Vue 3** 做的旅遊規劃 PWA：出發前排行程、旅途中看今天要做什麼、一起記帳，回國後變成手札和回顧。每個功能的入口和步驟，看 App 裡的「更多 → 使用說明」（內容在 `src/data/helpContent.ts`）；每一版改了什麼，看 [CHANGELOG.md](CHANGELOG.md)。

## ✨ 核心功能 (Features)

**出發前**
- **📅 行程規劃**：五步排好一趟，不用 AI 也能排；拖曳換順序、時間自動重算，有行程體檢、備案、周遊券試算。
- **📚 攻略**：從貼文、影片、網頁匯入，旅伴一起投票，再排進行程。
- **✅ 準備清單**：照目的地和季節給建議，可以分配誰帶。
- **📖 口袋書**：一張 A4 折成八頁小書，一人一本，手機沒電也看得到；背面是用行程做的雙六。也能印 A4 大本。

**旅途中**
- **☀️ 今天**：下一站怎麼去、天氣、末班車、床頭鐘、東西放哪。
- **📍 約集合、阿琵抽籤**：分頭逛約時間地點，誰到了看得到；不知道吃什麼就抽一個。
- **💰 記帳與結算**：多幣別、自訂分攤、拍收據、日本退稅清單，最後算出誰該給誰多少。
- **🗺️ 地圖**：每天的路線，11 個城市的捷運路網。
- **🗣️ 會話**：當地語言常用句和發音、計程車卡、飲食卡、拍菜單翻譯。
- **🕵️ 祕密行動**：旅途中的祕密任務遊戲，有臥底、接頭、拆彈、偵探任務和劇本殺，也有整趟玩同一本的長篇，和一個人也能玩的「昨天的旅人」。預設不開。

**回國後**
- **📔 旅行手札、旅程回顧、旅行護照**：貼照片、手寫、蓋章；自動整理回顧和圖卡、影片；收集圖鑑貼紙，幫吉祥物阿琵換裝。

**一起用、接其他服務**
- **👥 登入與旅伴**：Google 登入後多裝置同步，邀請旅伴一起編。兩個人同時改會合在一起。
- **🤖 AI**：Gemini 排行程、找票券、讀收據和訂單。
- **💬 連接 Claude**：在 Claude 聊天排一趟新的、放訂單、整理攻略和清單、記帳、做自己的頁面。提的修改都要自己按「套用」。
- **🟢 LINE 阿琵**：在 LINE 問行程、天氣、末班車，約集合、記帳。
- **📤 帶出去**：行事曆訂閱、每日桌布、把行程給朋友。
- **📱 PWA**：加到主畫面，沒網路也能看、能改，還有旅途提醒。

## 🛠️ 技術棧 (Tech Stack)

- **核心框架**：[Vue 3](https://vuejs.org/) (Composition API / Script Setup)
- **建置工具**：[Vite 7](https://vitejs.dev/)
- **程式語言**：[TypeScript](https://www.typescriptlang.org/)
- **狀態管理**：[Pinia](https://pinia.vuejs.org/) + `pinia-plugin-persistedstate` (本地狀態持久化)
- **路由管理**：[Vue Router 4](https://router.vuejs.org/)
- **UI & 樣式**：[Tailwind CSS 4](https://tailwindcss.com/) & Sass
- **地圖整合**：[Leaflet](https://leafletjs.com/) + [MapLibre GL](https://maplibre.org/)
- **登入與同步**：[Firebase](https://firebase.google.com/)（Authentication、Firestore、Storage）
- **伺服器函式與部署**：[Vercel](https://vercel.com/)（`api/`）
- **圖表分析**：[Chart.js](https://www.chartjs.org/) / [vue-chartjs](https://vue-chartjs.org/)
- **AI**：`@google/genai`
- **圖標庫**：[FontAwesome 7](https://fontawesome.com/)
- **拖曳互動**：[SortableJS](https://github.com/SortableJS/Sortable)
- **Markdown 解析**：[markdown-it](https://github.com/markdown-it/markdown-it)

## 🚀 安裝與執行 (Setup)

### 1. 安裝套件依賴 (Install Dependencies)
```bash
npm install
```

### 2. 雲端與 AI 設定 (Cloud & AI，選填)
什麼都不設定也能跑：資料只存在瀏覽器，不會出現登入。

- **登入、同步、旅伴、推播、LINE、連接 Claude**：照 [docs/cloud-setup.md](docs/cloud-setup.md) 設定 Firebase 和環境變數。改過 `firestore.rules` 或 `storage.rules` 要重新發布。
- **AI**：在 App 的「設定 → AI 設定」填自己的 Google Gemini API Key（到 [Google AI Studio](https://aistudio.google.com/app/apikey) 申請），只存在瀏覽器；或由管理者在伺服器設定，再用邀請碼開通。

### 3. 啟動開發伺服器 (Start Development Server)
```bash
npm run dev
```
> 提示：預設只有這台電腦連得到。要用同一個 Wi-Fi 的手機測試，改跑 `npm run dev -- --host`，測完就關掉；公用網路不要這樣開。

### 4. 建置生產版本 (Build for Production)
```bash
npm run build
```

### 5. 預覽生產版本 (Preview Production Build)
```bash
npm run preview
```

### 6. 型別檢查與測試 (Type Check & Tests)
```bash
npm run typecheck   # vue-tsc 型別檢查
npm test            # vitest 單元與元件測試
npm run check       # 兩者一起跑（CI 也會在每個 PR 執行）
```
測試檔放在被測檔案旁（`*.test.ts`）或 `__tests__/` 資料夾。

## 📂 專案結構 (Project Structure)

```text
api/              # Vercel 伺服器函式（AI、LINE、推播、行事曆、桌布、連接 Claude）
shared/           # 前端和伺服器共用的程式
scripts/          # 開場配樂、說明配圖等產生工具
firestore-tests/  # 安全規則與連接器的檢查
docs/             # 設定步驟與開發文件
src/
├── assets/       # 靜態資源 (含圖片、全域樣式)
├── components/   # 共用 Vue 元件 (如 Modals, Cards 等)
├── composables/  # Vue Composition API 邏輯封裝 (例如 zIndex 控制)
├── data/         # 預設資料與範例 (範例行程、使用說明、劇本等)
├── router/       # Vue Router 路由設定
├── services/     # 同步、AI、遊戲、選單等服務
├── stores/       # Pinia 狀態管理 (行程、記帳等)
├── utils/        # 工具函式 (時間處理、格式化、合併等)
└── views/        # 主要頁面元件 (今天、行程、記帳、口袋書等)
```

## 💻 編輯器推薦 (IDE Support)

建議使用 [VS Code](https://code.visualstudio.com/) 並搭配 [Vue - Official (前 Volar)](https://marketplace.visualstudio.com/items?itemName=Vue.volar) 擴充套件，以獲得最佳的 Vue 3 與 TypeScript 開發體驗。
