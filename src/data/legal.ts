/**
 * 隱私權政策、使用條款、資料來源（/legal/privacy、/legal/terms、/legal/sources）。不用登入就看得到。
 *
 * 寫的要跟 App 實際做的一樣：多收一種資料、多接一個服務、改保留多久，這裡要一起改，並更新 LEGAL_UPDATED。
 */
export type LegalPage = 'privacy' | 'terms' | 'sources'
export interface LegalLink { name: string; url: string; note: string }
export interface LegalSection { title: string; text?: string[]; list?: string[]; links?: LegalLink[] }
export interface LegalDoc { title: string; lead: string; sections: LegalSection[] }

export const LEGAL_UPDATED = '2027-01-01'
/** 對外的名字 */
export const OPERATOR = 'InRay'
/** 對外的聯絡信箱。空的就不顯示聯絡方式，等 App 改名後再補 */
export const CONTACT_EMAIL: string = ''

export const LEGAL_PAGES: { id: LegalPage; label: string }[] = [
    { id: 'privacy', label: '隱私權政策' },
    { id: 'terms', label: '使用條款' },
    { id: 'sources', label: '資料來源' },
]

/** 有信箱就請人寫信；沒有的話，說明現在找誰處理 */
const contact = (withoutEmail: string) => CONTACT_EMAIL ? `請寫信到 ${CONTACT_EMAIL}。` : `${withoutEmail}對外的聯絡方式還在準備，之後會補在這一頁。`

export const LEGAL: Record<LegalPage, LegalDoc> = {
    privacy: {
        title: '隱私權政策',
        lead: `「阿琵出發」是 ${OPERATOR} 個人製作的免費旅遊工具。這一頁說明 App 收哪些資料、拿來做什麼、誰看得到，還有你怎麼刪掉。`,
        sections: [
            {
                title: '不登入也能用',
                text: ['沒登入時，行程只存在你的裝置。查天氣、地圖、路線、地點、匯率時，會把需要的座標或搜尋的字送給提供資料的服務。', '「入境日本」頁幫你整理 Visit Japan Web 要填的資料，不會問也不會存護照資料。你住的城市只存在你的裝置。'],
            },
            {
                title: '登入後會存什麼、拿來做什麼',
                list: [
                    'Google 帳號的名字、email、大頭貼和帳號代號：用來登入，名字和大頭貼也讓旅伴認得你。兌換 AI 邀請碼時，會另外記下名字、email 和邀請碼，用來管理誰能用、用了幾次。',
                    '你放進來的內容：行程、清單、攻略、花費、日記和照片、手札、票券、收款帳號、信用卡名稱和回饋等。用來在你的裝置之間同步，還有跟旅伴一起用。',
                    '打開旅途提醒：推播要用的裝置識別資料、時區和排好的提醒。',
                    '連接 LINE：LINE 的顯示名稱、轉成亂碼的帳號代號、你傳給阿琵還沒處理的檔案和連結。讓 LINE 群組問行程時，只存轉成亂碼的群組代號；開了「群組早報」才會存能傳訊息的群組代號，關掉就刪。不存群組名稱和聊天內容。',
                    '連接 Claude：你允許它看的範圍和連接的憑證。',
                    '使用次數和網站速度的統計，用來擋濫用和改善速度。',
                ],
                text: ['只用在下面寫的用途。我們不放廣告，也不賣你的資料。'],
            },
            {
                title: '請不要放進來的資料',
                list: [
                    '完整的信用卡號、安全碼、密碼。',
                    '病歷、用藥這類健康資料，尤其是共用的行程，旅伴看得到。飲食卡勾的過敏和不吃的東西只存在你的裝置。',
                ],
            },
            {
                title: '放進別人的資料之前',
                text: ['旅伴的名字、照片、收款帳號、訂位資料也是個人資料。請先告訴對方你會放進阿琵出發，對方同意了再放；把照片或回顧分享出去之前，也先問過裡面的人。對方不想被放進來時，請刪掉。'],
            },
            {
                title: '誰看得到',
                list: [
                    '旅伴：共用的行程、花費、日記和照片、投票和留言，還有你的收款帳號。每一種誰看得到，寫在「設定 → 誰看得到」。',
                    '拿到分享連結的人：在連結失效前，看得到你選的內容。拿到行事曆或桌布網址的人，也看得到裡面的行程，請不要貼到公開的地方。',
                    '拿到邀請連結的人：你產生連結時留著「不登入也能拿離線版」的勾，對方不用登入就能拿走一份行程，看得到你的名字、每天的站、交通和票價、住宿和攻略；備註、旅伴、花費、每站估的金額、確認碼、清單不會給。邀請過期後，已經拿走的收不回來。',
                    '拿到投票連結的人：你按「請大家投票」傳出去的連結，不用登入就打得開，看得到行程名稱、還沒排的地方、旅伴名字，和誰想去哪裡。沒登入的人投票時選的或打的名字、投的票、提的地方，會跟這趟行程存在一起，刪掉行程就一起刪。連結兩週後過期，也可以隨時作廢。',
                    'LINE 群組裡的人：你讓群組問行程之後，群組每個人都問得到。',
                    `製作者：維護服務時技術上接觸得到雲端資料，只會在處理問題、防止濫用、你要求或法律規定時查看。`,
                ],
            },
            {
                title: '會交給哪些服務',
                list: [
                    'Google Firebase：登入、資料庫、照片。',
                    'Vercel：網站、伺服器和速度統計。',
                    'Google Gemini：你按下 AI 功能時，送出那次需要的文字或照片。用自己的免費金鑰時，Google 可能會拿內容去改善產品，也可能有人看到。',
                    'LINE、Claude（Anthropic）：你自己連接之後才會用到。交出去的內容照它們自己的隱私權政策處理。',
                    'Apple、Google、Mozilla 等推播服務：打開旅途提醒之後，用來把通知送到你的裝置。',
                    '天氣、地圖、路線、地點搜尋、匯率、圖片的服務：收到座標、搜尋的字和你的網路位址。名單在「資料來源」。',
                ],
                text: ['下面這些服務的伺服器可能在台灣以外的地方。'],
            },
            {
                title: '放多久',
                list: [
                    '你放的內容：到你刪除它或刪除帳號為止。',
                    '刪掉的行程：先放回收桶 30 天，滿了之後，擁有者下次打開 App 時才會刪掉。想馬上刪，到「我的行程」最下面的回收桶按「×」。',
                    'LINE 傳來還沒處理的東西：14 天後不再顯示，下次傳東西時清掉。',
                    '行程和頁面的分享連結 1 天後失效；邀請連結照你選的天數；行事曆和桌布網址用到你中斷為止。',
                    '備份、服務紀錄和每天的使用次數（只有帳號代號，沒有名字），會再留一段時間。',
                ],
            },
            {
                title: '刪除帳號之後',
                text: ['「設定 → 帳號與同步 → 刪除帳號」會刪掉你的帳號、你建立的雲端行程、個人紀錄、AI 開通紀錄、提醒，也會中斷 LINE、Claude、行事曆和桌布。你在別人行程裡寫的日記、照片、投票、留言，刪除時可以選一起刪，或留給旅伴。'],
                list: [
                    '會留在別人行程裡的：大家共用的行程、花費、「大家的」清單、旅伴名單裡的名字，和一起玩的遊戲紀錄。想拿掉，請行程的擁有者幫忙。',
                    '帳號如果被停用過 AI，會留下「停用」這一筆，沒有名字和 email。',
                    '別人已經下載、截圖、拿走的離線版，或已經送到 LINE、Claude 的內容，我們刪不到。',
                ],
            },
            {
                title: '你可以要求什麼',
                text: [
                    '你可以查詢、看、拿到複本、更正、刪除自己的資料，或要求停止使用，這是個人資料保護法給你的權利。大部分在 App 裡就能做：行程可以在「設定 → 備份與資料」匯出，連接的服務在「設定 → 已連接的服務」中斷。',
                    `App 裡做不到的，或你是被旅伴放進來、自己沒有帳號的人，${contact('請先找行程的擁有者幫忙。')}`,
                    '不提供資料也可以：不登入就不能同步、邀請旅伴、用 App 提供的 AI，其他功能照常。',
                ],
            },
            {
                title: '未成年人',
                text: ['未滿 18 歲，請先讓家長或監護人看過並同意再使用。AI 功能要滿 18 歲才能用。'],
            },
            {
                title: '安全和修改',
                text: ['資料傳送時有加密，並用權限規則限制誰能讀。沒有系統保證百分之百安全；發生資料外洩時，我們會依法通知受影響的人。', '這一頁有改時會更新上面的日期，重大的改變會在 App 裡通知。'],
            },
        ],
    },
    terms: {
        title: '使用條款',
        lead: `「阿琵出發」是 ${OPERATOR} 個人製作的免費旅遊工具，不是旅行社，也不代訂、不販售行程。使用前請看過這一頁，不同意就請不要使用。`,
        sections: [
            {
                title: '資訊請再確認一次',
                text: ['營業時間、票價、班次、末班車、天氣、氣象警報、匯率、退稅和信用卡回饋都可能變動或出錯，請以店家、業者、銀行和政府的公告為準。提醒和通知也可能晚到或沒收到，趕車、退房請自己再留意。'],
            },
            {
                title: 'AI 會寫錯',
                text: ['AI 排的行程、翻譯、收據金額和菜單說明只供參考，請看過再用。AI 功能要滿 18 歲才能使用，也請遵守 Google 的使用規定。'],
            },
            {
                title: '過敏、健康和安全，不要只靠 App',
                text: ['過敏請直接跟店員確認，飲食卡和菜單標籤都可能有錯。身體不舒服請就醫。遇到災害，請聽當地政府和現場人員的指示。', '玩祕密行動時，不要邊走邊看手機，不要進入禁止進入的地方，拍照前先問過對方。'],
            },
            {
                title: '分帳是試算',
                text: ['轉帳前請自己核對金額和收款帳號。App 不經手任何款項，旅伴之間的欠款請自己處理。'],
            },
            {
                title: '你放進來的內容',
                list: [
                    '內容還是你的。你同意 App 為了提供功能儲存、傳送，並顯示給你選擇的人看。',
                    '請只放你有權利放的東西。貼上別人的文章、照片或書的內容，再分享出去，可能侵害著作權。',
                    '放進旅伴的個人資料或照片之前，先問過對方。',
                ],
            },
            {
                title: '請不要這樣用',
                list: ['做違法的事、騷擾別人或侵害別人的權利。', '破解、繞過權限、大量自動存取，或影響別人使用。', '把邀請連結、AI 邀請碼拿去買賣。'],
                text: ['有下面的情況，我們可以停用相關功能、下架內容或停止提供服務。'],
            },
            {
                title: '內容侵害到你',
                text: [`發現 App 裡有侵害你權利的內容，${contact('請先找分享內容的人或行程的擁有者拿掉。')}`],
            },
            {
                title: '服務可能改變或停止',
                text: ['這是免費的個人作品，功能可能調整、暫停或結束。打算結束服務時，會盡量提早在 App 裡通知，讓你把資料匯出。訂位紀錄、票券和證件請自己另外留一份。'],
            },
            {
                title: '責任',
                text: ['在法律允許的範圍內，因為依賴 App 的資訊、服務中斷或資料遺失造成的損失，製作者不負賠償責任。故意或重大過失，以及法律規定不能免除或限制的責任，不在此限；你依消費者保護法、個人資料保護法享有的權利也不受影響。'],
            },
            {
                title: '名稱和商標',
                text: ['文中提到的店家、交通業者、LINE、Google、Anthropic（Claude）等名稱和商標屬於各自的權利人。「阿琵出發」和它們沒有合作或代言關係。'],
            },
            {
                title: '未成年人、修改和適用的法律',
                text: ['未滿 18 歲，請先讓家長或監護人看過並同意再使用。', '條款有改時會更新上面的日期，重大的改變會在 App 裡通知。', '這份條款適用中華民國（台灣）法律。你住的地方有不能排除的保護規定時，仍然適用。'],
            },
        ],
    },
    sources: {
        title: '資料來源',
        lead: '謝謝這些開放資料、服務和字型。內容屬於各自的權利人。',
        sections: [
            {
                title: '地圖和地點',
                links: [
                    { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', note: '地圖、地點搜尋（Nominatim）和路線資料，© OpenStreetMap 貢獻者，ODbL 授權' },
                    { name: 'OpenFreeMap、OpenMapTiles', url: 'https://openfreemap.org', note: '地圖圖磚和樣式' },
                    { name: 'routing.openstreetmap.de（FOSSGIS）', url: 'https://routing.openstreetmap.de/about.html', note: '步行、開車路線' },
                    { name: '地圖有錯？一起修正', url: 'https://www.openstreetmap.org/fixthemap', note: 'OpenStreetMap 誰都能修' },
                    { name: 'Overture Maps', url: 'https://docs.overturemaps.org/attribution/', note: '部分景點資料' },
                    { name: 'Natural Earth', url: 'https://www.naturalearthdata.com', note: '世界和各國地圖，公眾領域' },
                    { name: 'OurAirports', url: 'https://ourairports.com/data/', note: '機場資料，公眾領域' },
                ],
            },
            {
                title: '天氣、警報、匯率',
                links: [
                    { name: 'Weather data by Open-Meteo.com', url: 'https://open-meteo.com/', note: '天氣預報，CC BY 4.0，App 有換算和整理' },
                    { name: '日本氣象廳', url: 'https://www.jma.go.jp/jma/kishou/info/coment.html', note: '警報和注意報，App 有翻譯和整理，不是氣象廳發布的內容' },
                    { name: 'Frankfurter', url: 'https://frankfurter.dev', note: '參考匯率，不是銀行成交價' },
                ],
            },
            {
                title: '圖片和文字',
                links: [
                    { name: '維基百科', url: 'https://zh.wikipedia.org/wiki/Wikipedia:%E7%89%88%E6%9D%83%E4%BF%A1%E6%81%AF', note: '攻略封面圖從條目裡找，條目文字是 CC BY-SA 4.0' },
                    { name: 'Wikimedia Commons', url: 'https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia/zh', note: '攻略圖片，每張授權不同，作者和授權看圖片的來源連結' },
                    { name: 'Font Awesome Free', url: 'https://fontawesome.com/license/free', note: '圖示，CC BY 4.0' },
                ],
            },
            {
                title: '字型（SIL Open Font License 1.1）',
                links: [
                    { name: '粉圓（Huninn）', url: 'https://github.com/justfont/Huninn', note: 'justfont' },
                    { name: '芫荽（Iansui）', url: 'https://github.com/ButTaiwan/iansui', note: 'ButTaiwan' },
                    { name: '辰宇落雁體', url: 'https://openfontlicense.org', note: '劉瑋辰書寫、王礼瑜製作' },
                    { name: '霞鶩文楷 TC', url: 'https://github.com/lxgw/LxgwWenkaiTC', note: 'LXGW' },
                    { name: 'LXGW Marker Gothic', url: 'https://github.com/lxgw/LxgwMarkerGothic', note: 'LXGW' },
                    { name: 'Barlow Condensed', url: 'https://github.com/jpt/barlow', note: 'The Barlow Project Authors' },
                    { name: 'Noto Sans KR', url: 'https://fonts.google.com/noto/specimen/Noto+Sans+KR', note: 'Adobe、Google' },
                ],
            },
        ],
    },
}
