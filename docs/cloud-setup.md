# 雲端登入與同步：設定步驟

Easy Trip 用 Firebase（Authentication＋Firestore）做 Google 登入與跨裝置同步，免費方案（Spark）就夠用，不需要綁信用卡。
**沒有完成這些設定時，App 照常只用本機資料，不會顯示登入功能。**

## 1. 建立 Firebase 專案

1. 到 [Firebase Console](https://console.firebase.google.com/) 新增專案（可以不開 Google Analytics）。
2. **Authentication** → 開始使用 → 登入方式 → 啟用 **Google**。
3. **Authentication → 設定 → 授權網域**：加入正式網址（例如 `xxx.vercel.app` 與自訂網域）。`localhost` 預設已在清單中。
4. **Firestore Database** → 建立資料庫 → 選離你近的地區（例如 `asia-east1` 台灣）→ 以「正式版模式」建立。
5. **Firestore → 規則**：貼上 repo 根目錄 `firestore.rules` 的內容後發布；或用 Firebase CLI：`firebase deploy --only firestore:rules`。

## 2. 把網頁設定值放到環境變數

專案設定 → 一般 → 你的應用程式 → 新增「網頁」應用程式 → 複製 `firebaseConfig` 的值：

| 環境變數 | firebaseConfig 欄位 |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_APP_ID` | `appId` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `storageBucket`（可留空） |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId`（可留空） |

- **Vercel**：Project → Settings → Environment Variables，填好後重新部署。
- **本機開發**：複製 `.env.example` 為 `.env.local` 填入（`.local` 檔不會進 git）。

這些是公開的網頁設定值（會出現在前端程式碼裡），不是密鑰；資料能不能讀寫由 `firestore.rules` 決定。

## 3. 資料怎麼存

| 位置 | 內容 |
| --- | --- |
| `trips/{tripId}` | 標題、日期、旅伴、設定、幣別、備案、擁有者與成員 |
| `trips/{tripId}/days/d000…` | 每天的行程（一天一份） |
| `trips/{tripId}/expenses/{id}` | 每筆記帳一份（記錄建立者） |
| `trips/{tripId}/guides/{id}` | 攻略 |
| `trips/{tripId}/checklists/{id}` | 清單分類 |
| `trips/{tripId}/passes/{id}` | 票券（圖片超過約 700 KB 不上傳） |

- **只留在裝置上**：AI 金鑰與 AI 設定、Vlog 專案、會話紀錄。
- **離線**：Firestore 離線快取，沒網路也能看、能改，連上後自動上傳。
- **衝突**：以文件為單位。兩人同時改「不同天」或「不同筆帳」不會互相蓋掉；同時改同一份文件時以後送出的為準。

## 4. 疑難排解

- **另一台裝置登入後看不到行程**：打開「設定 → 帳號 → 雲端上的行程」。
  - 顯示「雲端拒絕讀取行程清單」：Firestore 規則沒有發布，或還是預設規則。請把 `firestore.rules` 的內容貼到 Firestore → 規則後按「發布」。
  - 清單是空的：確認兩台裝置登入的是同一個 Google 帳號，也確認另一台已經把行程上傳（行程清單上標示「雲端」）。
- **登入視窗跳出後馬上關閉**：Authentication → 設定 → 授權網域，要加入目前使用的網址（Vercel 的 Preview 網址每個分支不同）。

## 5. 刪除帳號與使用者資料

- App 內「設定 → 帳號 → 刪除帳號」：先刪掉這個帳號擁有的所有雲端行程（含每天、記帳等子文件），再刪除 Firebase 帳號。免費方案即可使用。這台裝置上「只在這台裝置」的行程會保留。
- 如果是從 Firebase 後台（Authentication → 使用者）直接刪人，資料不會自動清掉。想要自動清，可以安裝官方擴充功能「Delete User Data」（需要 Blaze 方案），設定建議：
  - Enable auto discovery：Yes，搜尋欄位填 `ownerId`
  - Cloud Firestore delete mode：Recursive（子文件才會一起刪）

## 6. 之後的階段

- 邀請旅伴、角色權限（共同規劃／記帳夥伴／檢視者／自訂）：會擴充 `members` 與 `firestore.rules`。
- LINE 登入：Vercel 函式 `/api/auth/line` 完成 LINE 授權後發 Firebase 自訂登入憑證，需要 LINE Login 頻道與 Firebase 服務帳號金鑰（只放在 Vercel 環境變數）。
