# 雲端登入與同步：設定步驟

阿琵出發用 Firebase（Authentication＋Firestore）做 Google 登入與跨裝置同步，免費方案（Spark）就夠用，不需要綁信用卡。
**沒有完成這些設定時，App 照常只用本機資料，不會顯示登入功能。**

## 1. 建立 Firebase 專案

1. 到 [Firebase Console](https://console.firebase.google.com/) 新增專案（可以不開 Google Analytics）。
2. **Authentication** → 開始使用 → 登入方式 → 啟用 **Google**。
3. **Authentication → 設定 → 授權網域**：加入正式網址（例如 `xxx.vercel.app` 與自訂網域）。`localhost` 預設已在清單中。
4. **Firestore Database** → 建立資料庫 → 選離你近的地區（例如 `asia-east1` 台灣）→ 以「正式版模式」建立。
   伺服器函式跑在東京（`vercel.json` 的 `regions`：`hnd1`），離台灣、日本的資料庫都近。資料庫放在別的洲的話，要改成離它近的地區，不然每次查資料都會慢。免費方案只能選一個地區。不要選香港（`hkg1`），Gemini API 在那裡不能用。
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
| `trips/{tripId}/votes` | 投票：登入的旅伴一人一份；`guest_…`（沒登入、從連結投的）、`add_…`（旅伴提的地方）、`round`（投票連結和這一輪決定了什麼）只有 `api/vote.js` 能寫 |
| `invites/{code}` | 邀請連結：行程、權限（可編輯行程／可記帳）、期限、是否作廢、能不能不登入拿離線版（`offline`，由 `api/offline.js` 讀） |

- **只留在裝置上**：自己的 AI 金鑰與 AI 設定、會話紀錄。
- **離線**：Firestore 離線快取，沒網路也能看、能改，連上後自動上傳。
- **衝突**：以文件為單位。兩人同時改「不同天」或「不同筆帳」不會互相蓋掉；同時改同一份文件時以後送出的為準。

## 4. 疑難排解

- **另一台裝置登入後看不到行程**：打開「設定 → 帳號 → 雲端上的行程」。
  - 顯示「雲端拒絕讀取行程清單」：Firestore 規則沒有發布，或還是預設規則。請把 `firestore.rules` 的內容貼到 Firestore → 規則後按「發布」。
  - 清單是空的：確認兩台裝置登入的是同一個 Google 帳號，也確認另一台已經把行程上傳（行程清單上標示「雲端」）。
- **登入視窗跳出後馬上關閉**：Authentication → 設定 → 授權網域，要加入目前使用的網址（Vercel 的 Preview 網址每個分支不同）。

## 5. 共用行程（邀請旅伴與權限）

- 擁有者在「設定 → 成員與邀請」產生邀請連結（可設定 1／7／30 天有效），用 LINE 或其他 App 傳給旅伴。旅伴用 Google 登入後按「加入行程」，加入後會看到最新的旅伴名單，選「我是哪一位」（也可以之後再選）。
- 旅伴名單建議先在「設定 → 行程資訊」建好；加入的人選了某位旅伴，記帳時「誰付錢」就預設是他。存取規則只允許每個人改自己的連結（擁有者可改每個人的），加入或認領時最多在名單最後加上自己的名字。
- 每位成員有兩個開關：**可編輯行程**（每天的行程、攻略、清單、票券、行程設定）和**可記帳**。兩個都關就是只能檢視。擁有者隨時可以改，也可以移除成員；成員可以自己退出。
- 被移除或改過權限的成員，不能再用之前的邀請連結加入，要給他新的連結。這需要新版的 `firestore.rules`；規則沒更新時，新版 App 會無法用邀請連結加入。
- 權限寫在 `firestore.rules`，不是只有畫面上擋：沒權限的修改不會送出，畫面會改回雲端版本並提示。
- 連結外流時按「作廢」，已經加入的人不受影響。刪除行程時，它的邀請連結會一起刪掉。
- **個人收款帳號**：登入的人在「設定 → 帳號與同步」填自己的收款帳號，存在 `users/<uid>`（只有本人能讀寫，最多 5 組），並自動同步到自己加入的雲端行程的 `members.<uid>.payments`，旅伴結算時看得到；沒綁定帳號的旅伴，才在記帳頁的「收款帳號」代填。這需要新版的 `firestore.rules`。
- **實際旅程**：今天頁按的「到了」存在 `users/<uid>/actual/<行程 id>`，只有本人能讀寫，旅伴和行程擁有者都看不到。這需要新版的 `firestore.rules`；還沒發布前，紀錄只存在那台裝置，發布後打開行程會自動補傳。
- **旅伴 ID**：`travelers` 是旅伴 ID 清單、`travelerNames` 是 ID → 名字，成員用 `members.<uid>.travelerId` 綁定。舊行程（`travelers` 直接是名字）由擁有者打開時自動轉換；轉換前成員不能改名。
- **結算鎖定**：按「結算」會在行程主文件寫入 `settlement`（轉帳清單、已轉帳勾選），有記帳權限的人可以寫；有 `settlement` 時規則禁止寫入記帳。不跟著行程內容同步，取消結算就是刪掉這個欄位。
- **旅伴名稱**：共用行程裡，還沒綁定帳號的旅伴只有擁有者能改名、新增、刪除；綁定後只有本人能改自己的名字（`renameMyTraveler` 規則：名單長度不變，只能把自己的舊名字換成不重複的新名字）。可編輯的成員不能再直接改旅伴名單。
- **更新規則**：這一版的 `firestore.rules` 有改，請重新貼到 Firestore → 規則並按「發布」（或 `firebase deploy --only firestore:rules`），否則邀請與加入會被拒絕。
- 規則測試：`npm run test:rules`（需要 Java，第一次會下載 Firestore 模擬器）。

## 6. 加到主畫面的 App 登入（同網域登入）

加到主畫面的 App 不能開彈出視窗，只能整頁導向到 Google 登入。現在的瀏覽器會擋跨網域的登入資料，登入網域（`xxx.firebaseapp.com`）跟 App 網址不同時，導回來就拿不到登入結果，看起來「登入後沒反應」。

解法是讓登入流程走 App 自己的網址：`vercel.json` 把 `/__/auth/*` 轉給 `api/firebase-auth.js`，再由它轉給 Firebase。要做的設定：

1. **Vercel**：Project → Settings → Environment Variables 新增
   - `VITE_FIREBASE_AUTH_SELF_HOSTS` = 正式網址的網域，例如 `apipitrip.com`（有多個用逗號分隔），環境勾 Production。
   - `VITE_FIREBASE_AUTH_DOMAIN` 維持原本的 `xxx.firebaseapp.com`，不用改。
2. **Google Cloud Console**（跟 Firebase 同一個專案）：APIs & Services → Credentials → OAuth 2.0 Client IDs → 「Web client (auto created by Google Service)」
   - Authorized JavaScript origins 加 `https://apipitrip.com`
   - Authorized redirect URIs 加 `https://apipitrip.com/__/auth/handler`
   - 按 Save，生效可能要等幾分鐘。
3. **Firebase Console**：Authentication → 設定 → 授權網域，確認有 `apipitrip.com`。
4. **重新部署**：改了環境變數要重新部署才會生效（合併 PR 或在 Vercel 按 Redeploy）。
5. 手機上打開主畫面的 App，重新整理一次拿到新版後再登入。

有兩個正式網址（例如自訂網域 `apipitrip.com` 和原本的 `travel-app-psi-taupe.vercel.app`）時，第 1～3 步兩個都要加，第 1 步用逗號分開。先做第 2、3 步，再改第 1 步，不然新網址會登不進去。

沒列在 `VITE_FIREBASE_AUTH_SELF_HOSTS` 的網址（例如 Vercel 預覽網址）照舊用 `xxx.firebaseapp.com` 登入，在一般瀏覽器分頁用彈出視窗即可。

## 7. 刪除帳號與使用者資料

- App 內「設定 → 帳號 → 刪除帳號」：先退出別人分享給你的行程，再刪掉這個帳號擁有的所有雲端行程（含每天、記帳等子文件，已加入的旅伴也會看不到）與個人資料（`users/<uid>`，收款帳號），最後刪除 Firebase 帳號。免費方案即可使用。這台裝置上「只在這台裝置」的行程會保留。
- 如果是從 Firebase 後台（Authentication → 使用者）直接刪人，資料不會自動清掉。想要自動清，可以安裝官方擴充功能「Delete User Data」（需要 Blaze 方案），設定建議：
  - Enable auto discovery：Yes，搜尋欄位填 `ownerId`
  - Cloud Firestore delete mode：Recursive（子文件才會一起刪）

## 8. App 提供的 AI（邀請碼＋每日上限）

使用者不用自己申請 Gemini 金鑰：登入後在「設定 → AI 設定」輸入你發的邀請碼就能用，每天有次數上限。金鑰只在 Vercel 伺服器（`api/ai.js`、`api/_lib/aiHandler.js`），不會出現在前端程式、Firestore 或瀏覽器。

**1. 準備 Gemini 金鑰（建議另開一把專用的）**
- [Google AI Studio](https://aistudio.google.com/app/apikey) 建立金鑰。若要超過免費額度，需要在該 Google Cloud 專案綁定帳單。
- Google Cloud Console → APIs & Services → Credentials → 這把金鑰 → **API restrictions** 選「Restrict key」，只勾 **Generative Language API**。
- Billing → Budgets & alerts 設一個月預算（例如 NT$300）與 50%／90%／100% 通知。

**2. 準備 Firebase 服務帳戶（伺服器用來驗證登入、記錄用量）**
- Firebase Console → 專案設定 → 服務帳戶 → 產生新的私密金鑰，下載 JSON。
- 這個檔案等同最高權限，不要放進 git，也不要傳給別人。

**3. Vercel → Project → Settings → Environment Variables**（全部**不能**用 `VITE_` 開頭，否則會被打包進前端）

| 名稱 | 內容 | 必填 |
| --- | --- | --- |
| `GEMINI_API_KEY` | 第 1 步的金鑰 | 是 |
| `FIREBASE_SERVICE_ACCOUNT` | 第 2 步 JSON 的完整內容（或 base64） | 是 |
| `AI_ADMIN_EMAILS` | 管理者的 Google 信箱，逗號分隔；管理者不用邀請碼，並可在設定頁產生邀請碼 | 是 |
| `AI_DAILY_LIMIT_PER_USER` | 每人每天次數，預設 50 | 否 |
| `AI_DAILY_LIMIT_TOTAL` | 全站每天總次數，預設 500，保護帳單 | 否 |
| `AI_ALLOWED_MODELS` | 允許的模型，逗號分隔，預設 `gemini-3.8-flash,gemini-3.5-flash-lite,gemini-4-hydrogen`；其他模型自動改用第一個 | 否 |
| `AI_DEFAULT_MODEL` | 預設模型，需在允許清單內 | 否 |
| `AI_ALLOW_SEARCH` | `0` 關閉 Google 即時搜尋（搜尋超過免費額度會另外計費），預設開啟 | 否 |
| `AI_DISABLED` | `1` 立即暫停 App 提供的 AI（緊急停止用） | 否 |

設定完重新部署（環境變數改了不會套用到已經部署好的版本）。`package.json` 的 `engines.node` 已指定 24.x，Vercel 會自動用 Node 24（新版 Firebase 套件要求 Node 24.12 以上）。

**4. 發邀請碼**
- 用 `AI_ADMIN_EMAILS` 裡的帳號登入 → 設定 → AI 設定 → 「邀請碼管理」→ 產生邀請碼 → 按「分享邀請」。手機會打開系統分享（LINE、訊息…），電腦會複製一段邀請文字。
- 邀請文字裡的連結長這樣：`https://你的網址/?ai=ABCD-2345`。對方點開、用 Google 登入後就會自動開通，不用輸入邀請碼，也不用自己的金鑰；自動開通失敗時，設定頁會打開並預先填好邀請碼。
- 可設定可用人數、有效天數、每人每天次數；可作廢邀請碼（已開通的人不受影響）、調整個人上限或停用某個人。
- 每日用量在台灣時間午夜歸零；AI 呼叫失敗不扣次數。

**資料**：`aiInvites`（邀請碼）、`aiAccess`（開通名單）、`aiUsage/<日期>`（每日用量），`firestore.rules` 禁止前端讀寫，只有伺服器能碰。

**出錯時怎麼查**
- 設定頁「App 提供的 AI」會直接顯示原因，例如「Vercel 沒有設定環境變數 FIREBASE_SERVICE_ACCOUNT」「服務帳戶和前端用的不是同一個 Firebase 專案」。
- 要看完整錯誤：Vercel → 專案 → 上方 **Logs** → 右上時間選「Last 30 minutes」→ 搜尋框輸入 `/api/ai` → 點紅色那一列，右側的訊息就是原因（以 `AI endpoint error`、`AI handler failed to load` 或 `Firebase Admin init failed` 開頭）。
- 預覽網址（PR 的 Preview）和正式網址的環境變數是分開的：新增環境變數時要勾 **Preview**，預覽站才拿得到。

**測試**：`npm run test:ai` 在 Auth＋Firestore 模擬器上跑 `api/_lib/aiHandler.js`（需要 Java）。

## 9. 旅途提醒（推播通知）

旅途中的早安天氣、出門、晚上記帳提醒。使用者在「設定 → 旅途提醒」開啟；iPhone 要先「加入主畫面」（iOS 16.4 以上）。

1. 產生一組 VAPID 金鑰（只要做一次）：
   ```bash
   npx web-push generate-vapid-keys
   ```
2. 在 Vercel → Settings → Environment Variables 新增（Production 和 Preview 都勾）：

   | 名稱 | 內容 |
   | --- | --- |
   | `VAPID_PUBLIC_KEY` | 上一步的 Public Key |
   | `VAPID_PRIVATE_KEY` | 上一步的 Private Key（不要用 `VITE_` 開頭） |
   | `VAPID_SUBJECT` | `mailto:你的信箱` |
   | `CRON_SECRET` | 自己產生的一長串亂碼，例如 `openssl rand -hex 24` |

   也需要第 8 節的 `FIREBASE_SERVICE_ACCOUNT`（訂閱和提醒存在 Firestore 的 `pushSubs`、`pushReminders`，前端讀不到）。
3. 排程：Vercel 免費方案的 Cron 一天只能跑一次，所以用 GitHub Actions 每 5 分鐘呼叫一次（`.github/workflows/push-tick.yml`）。到 GitHub → Settings → Secrets and variables → Actions 新增：
   - `APP_URL`：正式網址，例如 `https://xxx.vercel.app`
   - `CRON_SECRET`：跟 Vercel 的一樣
   
   設定好後可以在 Actions →「旅途提醒排程」按 Run workflow 試一次。GitHub 的排程偶爾會晚幾分鐘。
4. 重新部署 Vercel。

提醒是開啟的那台裝置依行程算好、送到伺服器排隊的；改行程、換行程後 App 會自動重新排。超過 30 分鐘還沒送出的提醒會直接丟掉，不會一次跳出一堆。

## 10. 一分鐘日記的照片（Firebase Storage）

日記的文字、心情、讚／雷存在 Firestore（`trips/{id}/diary/{日期}_{uid}`），照片存在 Firebase Storage（`trips/{id}/diary/{uid}/…jpg`，長邊 1600px，一張約 200–400 KB）。Firebase Storage 需要 **Blaze（隨用隨付）方案**，但有免費額度（[Firebase 說明](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)）。

1. Firebase Console →「升級」改成 Blaze，順便到 Google Cloud Billing 設**預算警示**（例如每月 US$5）。
2. Firebase Console → Build → **Storage** →「開始使用」，地區選 `asia-east1`（台灣），先用「正式版模式」。
3. 複製 Storage 頁面上方的 bucket 名稱（例如 `你的專案.firebasestorage.app`），到 Vercel 新增環境變數 `VITE_FIREBASE_STORAGE_BUCKET`（Production、Preview 都勾），重新部署。
4. 發布規則：
   ```bash
   firebase deploy --only firestore:rules,storage
   ```
   或把 `storage.rules` 的內容貼到 Firebase Console → Storage → 規則。第一次發布時 Console 可能會問要不要讓 Storage 規則讀取 Firestore（規則用 `firestore.get` 確認是不是行程成員），按允許。
5. 測試規則：`npm run test:rules:diary`（模擬器，需要 Java）。

還沒設定好之前，日記照樣可以寫文字，只是不能放照片（畫面會提示）。本機行程（沒上傳雲端）的照片縮成長邊 800px 存在這台裝置。

## 11. 回顧圖卡要畫日記照片（Storage 跨網域讀取 CORS）

「旅程回顧 → 分享」會把日記照片畫進圖卡。瀏覽器要從 Firebase Storage 讀照片來畫，bucket 必須允許 App 的網址讀取（CORS），不然雲端照片畫不進去（圖卡其他內容照常，畫面會提示幾張沒畫進去）。本機行程的照片存在裝置上，不需要這一步。

1. 打開 repo 根目錄的 `cors.json`，確認 `origin` 裡有你的正式網址；要在 Vercel 預覽版測試就加上預覽網址（每個分支的預覽網址不一樣）。只開放 `GET`，只讀不寫。
2. 用 Google Cloud 指令套到 bucket（bucket 名稱就是 `VITE_FIREBASE_STORAGE_BUCKET` 的值）：
   ```bash
   gcloud storage buckets update gs://你的bucket --cors-file=cors.json
   ```
   沒有安裝 gcloud 的話，可以在 [Google Cloud Console](https://console.cloud.google.com/) 右上角開 Cloud Shell，把 `cors.json` 上傳後執行同一行。不知道 bucket 名稱就先跑 `gcloud storage buckets list --format="value(name)"`。
3. 確認：`gcloud storage buckets describe gs://你的bucket --format="default(cors_config)"`。
4. 改了網址（換網域、加預覽網址）要重新套一次。

## 12. LINE 阿琵（LINE 官方帳號）

使用者在 LINE 問行程、記帳、傳訂單。沒設定的話，App 裡不會出現「連接 LINE」。回覆訊息不會用到官方帳號每月的免費則數。只有群組打開的「早報」是主動傳的，照群組人數算則數，用到免費額度的 75% 就停。早報靠第 9 節的排程（`CRON_SECRET`、`VAPID_*`、GitHub Actions）送，沒設定的話開不了。

1. **建立官方帳號**：到 [LINE Official Account Manager](https://manager.line.biz/) 用 LINE 登入，建立一個帳號，名稱可以用「阿琵」。
2. **打開 Messaging API**：同一個網站，右上角「設定」→「Messaging API」→ 啟用。會問你要選哪個 Provider（提供者），沒有就新增一個。**選了之後不能改。**
3. **拿兩組金鑰**：到 [LINE Developers](https://developers.line.biz/console/)，打開剛剛的 channel：
   - 「Basic settings」分頁的 **Channel secret**。
   - 「Messaging API」分頁最下面的 **Channel access token (long-lived)**，按 Issue。
4. **放到 Vercel**：Settings → Environment Variables 新增後，重新部署。不要用 `VITE_` 開頭，也不要貼到聊天或 GitHub。

   | 名稱 | 內容 |
   | --- | --- |
   | `LINE_CHANNEL_SECRET` | Channel secret |
   | `LINE_CHANNEL_ACCESS_TOKEN` | Channel access token |

   也需要第 8 節的 `FIREBASE_SERVICE_ACCOUNT`。
5. **設定 Webhook**：回到「Messaging API」分頁，Webhook URL 填 `https://你的正式網址/api/line`，按 Verify 看到 Success，再打開 **Use webhook**。要先做完第 4 步，Verify 才會成功。
6. **關掉自動回覆**：Official Account Manager →「回應設定」，把「加入好友的歡迎訊息」和「自動回應訊息」關掉，不然會跟阿琵一起回。
7. **開放加入群組**（要讓旅伴在群組問才需要）：Official Account Manager →「設定 → 帳號設定」，把「加入群組或多人聊天室」改成接受。也可以在 LINE Developers 的「Messaging API」分頁打開 **Allow bot to join group chats**。
8. **試一次**：App →「設定 → 已連接的服務 → 連接 LINE」，照畫面傳代碼，再問「今天」。

在 LINE 記的帳、日記、要買的寫進那趟行程的 `expenses`、`diary`、`checklists`，跟 App 寫的一樣。其他資料存在 Firestore 的 `lineCodes`、`lineLinks`、`lineInbox`、`lineGroupCodes`、`lineGroups`、`lineDrafts`，前端讀不到，`firestore.rules` 不用改。檔案不存在這裡，打開時才向 LINE 拿。

出錯時：Vercel → Logs 搜尋 `/api/line`。401 是 Channel secret 不對；`line reply failed 401` 是 access token 不對。

## 13. AI 聊天 App 連接器（MCP）

使用者把 `https://你的正式網址/api/mcp` 加到 Claude，就能在聊天時查行程、提出修改、做「我的頁面」的草稿。只需要第 8 節的 `FIREBASE_SERVICE_ACCOUNT`，不用另外申請，`firestore.rules` 也不用改。

- **誰能連**：只有 `shared/connector.js` 的 `CLIENTS` 列的：Claude（claude.ai、claude.com，和在自己電腦上跑的 Claude Code）。授權完只會回到它的固定網址。要多接一個 App，就在那裡加它公布的 client_id 和回呼網址；拿掉的話，已經連好的也馬上失效。ChatGPT、Grok、Grok Bot 做過又先拿掉，做法在 PR #99、#102、#105。
- **它能做什麼**：查行程、攻略和清單，提出修改（攻略和清單的工具在 `api/_lib/mcpLists.js`，記帳、票券、會話句在 `api/_lib/mcpMoney.js`，這幾種只進不出，讀不到原本存的）。伺服器不會改行程，修改先放在 `tripProposals`，使用者在 App 的 `/connect` 按「套用」才由 App 寫進去。開新行程（`api/_lib/mcpNewTrip.js`）也放在同一個地方，按「建立行程」才會有。做頁面（`api/_lib/pageDrafts.js`）是直接寫進使用者自己的 `users/{uid}/pages`，但只寫草稿，在 App 按「啟用」才會用；格式要和 `src/services/myPages.ts` 一致。
- **資料放哪**：`oauthCodes`（授權碼，5 分鐘）、`oauthGrants`（每個連接一份，鑰匙只存雜湊）、`tripProposals`（放 14 天）。前端都讀不到。
- **每日上限**：在 `api/_lib/dailyLimit.js`，`connect` 是連接、`mcp` 是查詢、提修改和做頁面。
- **要多一種功能**：在 `shared/connector.js` 的 `SCOPES` 加權限，在 `api/_lib/mcpTools.js` 的 `TOOLS` 加工具，再到 `src/components/connector/ConnectorConsent.vue` 寫清楚使用者會同意什麼。會多給出資料的權限要放進 `ASK_SCOPES`，授權頁有送出 `also` 才給，還留著舊授權頁的裝置就不會不小心同意。已經連好的人看不到新工具，要在 App 中斷後重新連接一次。只讀資料的工具要標 `readOnlyHint: true`。
- **測試**：`npm run test:connector` 會開 Firebase 模擬器，用官方的 MCP 用戶端從授權走到提出修改、存頁面草稿。

出錯時：Vercel → Logs 搜尋 `/api/mcp` 或 `/api/oauth`。

- Claude 說連不上：用瀏覽器打開 `https://你的正式網址/.well-known/oauth-protected-resource/api/mcp`，要看到一小段 JSON。看到 App 畫面或登入頁，代表網址轉址不對，或網站開了 Vercel 的 Deployment Protection（預覽網址常常有開，請用正式網址）。
- 503 是沒有設定 `FIREBASE_SERVICE_ACCOUNT`。

## 14. 之後的階段

- LINE 登入：Vercel 函式 `/api/auth/line` 完成 LINE 授權後發 Firebase 自訂登入憑證，需要 LINE Login 頻道與 Firebase 服務帳號金鑰（只放在 Vercel 環境變數）。

## 旅行手札和印章的備份

存在 Firestore，不用 Storage：手札在 `users/{uid}/journal/{tripId}`（底下 `pages`、`files`），印章在 `users/{uid}/stamps/{id}`，只有本人能讀寫。要重新發布 `firestore.rules` 才會開始備份，沒發布前資料留在各自的裝置。

用量：照片長邊 1280px，一張約 200–400 KB，存 30 張的手札約 9 MB，Firestore 免費的 1 GB 大約放得下 100 本。App 限制一本最多備份 50 MB。打開一本會讀「頁數＋1」份文件，照片只有第一次在那台裝置打開時才下載。
