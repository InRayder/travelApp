/**
 * App 內「使用說明」頁的內容（/help）。
 *
 * 維護規則（見 CLAUDE.md「使用說明」一節）：
 * - 新增、修改、移除任何使用者看得到的功能時，同一個 PR 要更新這裡（入口、步驟、注意事項、AI 次數、標籤）。
 * - 升版（package.json 的 major.minor 變了）前，把整份說明對過一次，再把 HELP_REVIEWED_FOR 改成新版號；
 *   沒改的話 helpContent 測試會失敗，提醒要檢查。
 */

/** 這份說明最後一次整份對過的版本（major.minor） */
export const HELP_REVIEWED_FOR = '0.7'

export type HelpTag = 'ai' | 'companions' | 'login' | 'edit' | 'setup'

export const HELP_TAGS: Record<HelpTag, { label: string; icon: string; desc: string; cls: string }> = {
  ai: { label: '用到 AI', icon: 'fa-solid fa-wand-magic-sparkles', desc: '會用掉 AI 次數；沒開通 AI 時按鈕不會出現', cls: 'bg-[#EAE1F2] text-[#5B3F7A]' },
  companions: { label: '有旅伴才出現', icon: 'fa-solid fa-user-group', desc: '行程有兩位以上旅伴或其他成員時才看得到', cls: 'bg-[#E3ECD6] text-[#3E5124]' },
  login: { label: '需要登入', icon: 'fa-solid fa-cloud', desc: '要先在「設定 → 帳號與同步」用 Google 登入', cls: 'bg-[#DFE8F2] text-[#2F5785]' },
  edit: { label: '需要編輯權限', icon: 'fa-solid fa-pen', desc: '共用行程裡「只能檢視／只能記帳」的旅伴不能用', cls: 'bg-[#F3E7CA] text-[#8A6A00]' },
  setup: { label: '需要管理者設定', icon: 'fa-solid fa-screwdriver-wrench', desc: '要由架站的人先做好雲端設定才會生效', cls: 'bg-[#EEEEEE] text-[#5A5348]' }
}

export interface HelpFeature {
  /** 穩定的 id，可用 /help?f=<id> 直接打開這一項 */
  id: string
  title: string
  /** 入口：從哪裡點進來 */
  where: string
  /** 一句話說明在做什麼 */
  what: string
  steps?: string[]
  notes?: string[]
  /** 會用掉幾次 AI；有填就會列進「AI 次數一覽」 */
  ai?: string
  tags?: HelpTag[]
  /** 搜尋用的額外關鍵字 */
  keywords?: string[]
}

export interface HelpSection {
  id: string
  title: string
  icon: string
  /** 對應的頁面路徑（沒有獨立頁面的章節不填） */
  route?: string
  intro: string
  features: HelpFeature[]
}

export const HELP_SECTIONS: HelpSection[] = [
  {
    id: 'start',
    title: '快速上手',
    icon: 'fa-solid fa-flag-checkered',
    intro: '第一次用先看這裡：範例行程、怎麼開新行程、畫面怎麼切換。',
    features: [
      {
        id: 'example-trip',
        title: '範例行程「九州冬季 5 天」',
        where: '第一次打開 App 就會看到；之後在「我的行程」標示「範例」',
        what: '每個功能都放了示範資料（行程、交通、票券、攻略、記帳、清單、日記、投票留言、預算），可以隨便點來看。',
        notes: [
          '範例行程只要改過任何東西，就不再算範例（不會被覆蓋，也會跟著上傳雲端）。',
          '想重來可以到「設定 → 備份與資料 → 載入範例行程」。'
        ],
        keywords: ['範例', '示範', '九州', '福岡']
      },
      {
        id: 'my-trips',
        title: '我的行程（切換、新增、刪除）',
        where: '手機：點最上面的行程名稱；iPad／電腦：左上角「ET」或「更多 → 切換行程」',
        what: '列出這台裝置與雲端上的所有行程，可以切換、新增、刪除，也看得到哪些是雲端、只在這台裝置、共用幾人、別人分享的。',
        steps: [
          '按「新增行程」自己從空白開始，或按「AI 幫我排一趟」讓 AI 排好整趟。',
          '登入時新建的行程可以選「同步到雲端」或只留在這台裝置。'
        ],
        keywords: ['切換', '新增行程', '刪除行程', '行程清單']
      },
      {
        id: 'layout',
        title: '畫面與導覽',
        where: '整個 App',
        what: '手機底部是「今天、行程、攻略、記帳、更多」；更多裡有清單、對話、旅遊小冊、AI 拍拍、設定、使用說明。iPad 橫放與電腦是左側深色導覽列，iPad 直放是底部浮動分頁列。',
        notes: [
          '寬度 768px 以上自動換成平板版面：行程變成時間軸＋大地圖，攻略、記帳、清單都改成並排。',
          '手機往下捲時上面的大標題會縮小，捲回頂端再展開。'
        ],
        keywords: ['導覽列', '更多', 'iPad', '平板', '電腦版']
      },
      {
        id: 'install',
        title: '加到主畫面、離線使用',
        where: '瀏覽器分享選單「加入主畫面」，或 App 跳出的安裝提示',
        what: '加到主畫面後像一般 App 一樣開啟，沒網路也能看、能改，連上網路後自動同步。',
        notes: [
          'Android 長按 App 圖示可以直接打開「今天」「拍收據」「拍菜單」「記一筆」（要重新加到主畫面才會出現）。',
          'iPhone 要加到主畫面才能收旅途提醒（iOS 16.4 以上）。',
          '主畫面圖示是炭灰底的黃色車票。iPhone 之前加過的會留著舊圖示，想換新的就刪掉重加一次；Android 通常會自己更新。',
          '在其他 App 按「分享」選 Easy Trip，可以把貼文或連結直接丟進攻略的 AI 匯入。'
        ],
        keywords: ['PWA', '安裝', '離線', '捷徑', '分享']
      },
      {
        id: 'tags-legend',
        title: '說明裡的標籤是什麼意思',
        where: '每一項功能標題旁',
        what: '「用到 AI」會用掉 AI 次數；「有旅伴才出現」只有多人行程看得到；「需要登入」要先用 Google 登入；「需要編輯權限」共用行程裡只能檢視的人不能用；「需要管理者設定」要架站的人先開好雲端服務。',
        keywords: ['標籤', '圖示']
      }
    ]
  },
  {
    id: 'today',
    title: '今天',
    icon: 'fa-solid fa-sun',
    route: '/today',
    intro: '旅途中最常看的一頁：下一站怎麼去、今天天氣、花了多少、晚上寫日記。旅途中打開 App 會直接進到這裡。',
    features: [
      {
        id: 'today-overview',
        title: '今天的總覽',
        where: '底部導覽「今天」',
        what: '問候與今天進度（第幾站、整趟第幾天）、逐 3 小時天氣（會下雨提醒帶傘）、今晚住哪、今天花了多少與行程預估的比較、「記一筆」。',
        notes: [
          '天氣來自 Open-Meteo，只看得到 16 天內的預報。',
          '可以切換預覽旅途中任何一天的樣子。',
          '旅途中新增記帳時，日期預設是今天。'
        ],
        keywords: ['天氣', '住宿', '今日花費', '進度']
      },
      {
        id: 'today-next',
        title: '下一站卡',
        where: '今天頁最上面',
        what: '幾點要出門（倒數）、怎麼去（每段交通、月台）、一鍵 Google Maps 導航，景點還有拍照光線建議。',
        notes: ['導航會依交通方式選步行、開車或大眾運輸。', '下一站是餐廳時多一個「拍下來翻譯」，直接拍菜單。'],
        keywords: ['導航', '出門', '倒數', 'Google Maps']
      },
      {
        id: 'today-countdown',
        title: '出發倒數任務',
        where: '出發前的今天頁',
        what: '依離出發幾天列出該做的事：D-60 護照與訂房、D-30 保險與周遊券、D-14 網卡換匯、D-7 天氣與預約、D-1 線上報到。',
        notes: ['勾選會同步到清單的「行前準備」。', '依目的地調整，例如日本才有 Visit Japan Web、韓國有 K-ETA。'],
        keywords: ['D-倒數', '行前', '護照', '保險']
      },
      {
        id: 'today-tomorrow',
        title: '明天預告與晚上回顧',
        where: '今天頁下方',
        what: '明天第一站、幾站、早上幾點出發、要不要換住宿；晚上可以選「今天最喜歡哪一站」記下亮點，回國後今天頁會列出每天的亮點。',
        keywords: ['明天', '回顧', '亮點']
      },
      {
        id: 'diary',
        title: '一分鐘日記',
        where: '今天頁「一分鐘日記」（傍晚以後或今天行程走完會變成醒目的深色按鈕）',
        what: '選 1–3 張最喜歡的照片、寫一句話、選心情，今天去的每一站按讚或踩雷。每天隨時都能寫、能改，也可以跳過。',
        steps: ['按「一分鐘日記」。', '選照片、寫一句話、選心情。', '替今天的每一站按讚或踩雷，按儲存。'],
        notes: [
          '每人每天一篇；只能看、只能記帳的旅伴也能寫自己的，同一天旅伴寫的也看得到。',
          '顯示連續寫了幾天。',
          '照片要上傳到雲端，需要管理者先開好 Firebase Storage；還沒開好時可以先寫文字。'
        ],
        tags: ['setup'],
        keywords: ['日記', '照片', '心情', '讚', '雷']
      },
      {
        id: 'diary-ai',
        title: 'AI 幫我寫一句',
        where: '一分鐘日記裡的「AI 幫我寫一句」',
        what: '依今天去的地方、讚雷、心情（有選照片會一起看）給三個草稿，點一個帶入後再自己改。',
        ai: '每按一次 1 次',
        tags: ['ai'],
        keywords: ['日記', '草稿', '一句話']
      },
      {
        id: 'replan',
        title: 'AI 現場重排（計畫有變？）',
        where: '今天頁「計畫有變？」那一排：晚了 1 小時、下雨了、腳好痠、其他狀況',
        what: 'AI 依現在時間、天氣和今晚住宿，重排今天還沒開始的站，可以加附近的替代點（雨天室內景點、休息的咖啡廳）。',
        steps: ['按一個狀況（其他狀況可以補一句話）。', '看預覽：新舊時間、新加的、要移到備案的。', '按「套用」才會改；改完可以「復原剛剛的重排」。'],
        notes: ['住宿和航班不會動。', '拿掉的站放進備案，之後還能排回來。'],
        ai: '每次 1 次',
        tags: ['ai', 'edit'],
        keywords: ['重排', '下雨', '遲到', '計畫有變']
      }
    ]
  },
  {
    id: 'itinerary',
    title: '行程',
    icon: 'fa-solid fa-suitcase-rolling',
    route: '/',
    intro: '一天一天排行程、交通和住宿。手機是清單，iPad／電腦是時間軸加大地圖。',
    features: [
      {
        id: 'wizard',
        title: 'AI 幫我排一趟（開新行程精靈）',
        where: '我的行程 → 「AI 幫我排一趟」',
        what: '回答 5 題（去哪、什麼時候幾天、已訂的機票飯店、跟誰去、喜歡什麼與步調），AI 先排出整趟大綱與攻略卡，再一天一天排出有時間、交通、預估花費的行程。',
        steps: [
          '回答問題；已訂的機票、飯店可以貼訂單文字或截圖讓 AI 填。',
          '可以讓 AI 依你的回答再追問一輪（住宿預算、周遊券、一定要去的…）。',
          '每天可以「採用」或「換一個」，也可以「全部採用」；沒採用的那天留空白自己排。',
          '勾「一併建立行前清單」會順便建好清單，AI 再依景點補幾項。'
        ],
        notes: [
          '已訂的航班與住宿是固定點：第一天依抵達時間開始、最後一天依起飛時間收尾、每晚從住的地方出發。',
          '天數多時每天站數會自動控制；某天逾時會自動改用精簡版再排一次。',
          '勾選的攻略卡會加到攻略的「想去」。'
        ],
        ai: '天數＋1 次；換一天再 1 次；讀訂單、追問、補清單各 1 次',
        tags: ['ai'],
        keywords: ['精靈', '自動排', '排行程', '新行程', '大綱']
      },
      {
        id: 'days',
        title: '天數列：切換、新增、刪除天數',
        where: '行程頁上方的日期列',
        what: '點日期切換到那一天；可以新增天數，刪除某一天時那天的行程會移到備案。',
        notes: [
          '手機用手指左右滑；電腦可以用滑鼠滾輪、拖曳或兩側箭頭捲到其他天，選中的那天會自動捲進畫面。',
          '至少要保留一天；日期會自動重算。'
        ],
        tags: ['edit'],
        keywords: ['日期', '天數', '刪除天', '左右滑']
      },
      {
        id: 'event-edit',
        title: '新增、插入、編輯一站',
        where: '行程頁每一站點開；兩站之間的「＋」在這裡插入',
        what: '設定類別、時間（開始／結束）、地點、預算、備註、訂房與門票連結；住宿可以填入住退房日期、時間、地址。',
        notes: [
          '有填結束時間才會檢查和其他站重疊；時間衝突的站會用紅框標示。',
          '「AI 生成」可以替這一站寫一段深度導覽（必看重點、參觀撇步）。'
        ],
        ai: '「AI 生成」導覽每次 1 次',
        tags: ['edit'],
        keywords: ['編輯', '新增', '插入', '住宿', '地點', '時間衝突']
      },
      {
        id: 'transport',
        title: '交通（怎麼到這裡）',
        where: '編輯一站 → 「怎麼到這裡」；行程上兩站之間的交通段點開',
        what: '每一段可以設定交通方式、業者、路線、方向、月台、車廂、費用、出發抵達時間、其他班次、用哪張周遊券。',
        notes: [
          '「AI 推薦」依起點、終點建議怎麼搭。',
          '平板版會顯示抵達後距離下一站開始的餘裕，會遲到時標紅。',
          '交通段有綁票券時可以直接打開票券（自動調亮螢幕方便掃）。'
        ],
        ai: '「AI 推薦」每次 1 次',
        tags: ['edit'],
        keywords: ['交通', '電車', '公車', '班次', '月台', '周遊券']
      },
      {
        id: 'reorder',
        title: '拖曳排序、時間自動重算',
        where: '行程頁每一站的拖拉把手',
        what: '拖曳換順序，後面的時間會自動重算。',
        tags: ['edit'],
        keywords: ['拖曳', '排序', '順序']
      },
      {
        id: 'backup',
        title: '備案',
        where: '行程頁每天下方的「備案」',
        what: '暫時不排的站放這裡（下雨備案、刪掉的天、AI 拿掉的站都會來這），隨時可以排回正式行程。',
        tags: ['edit'],
        keywords: ['備案', '雨天', '候補']
      },
      {
        id: 'map',
        title: '地圖',
        where: '手機：行程頁切換「地圖」；iPad／電腦：右邊大地圖',
        what: '標出當天每一站和路線；平板版點地圖上的站會跳出詳細卡（導航、攻略、記帳、編輯、交通、優惠、住宿）。',
        notes: ['地圖樣式在「設定 → 偏好」換。'],
        keywords: ['地圖', '路線']
      },
      {
        id: 'trip-check',
        title: '行程體檢',
        where: '行程頁的「體檢」按鈕（有要處理的問題會顯示數字）',
        what: '列出整趟的問題：時間重疊、交通來不及、走路超過 25 分鐘、太早太晚、一天超過 8 站、中午沒排吃飯。能修的附一鍵修正。',
        steps: ['按「體檢」看問題清單。', '按各項的一鍵修正（改時間、改搭大眾運輸、移到備案）。', '想再查公休日、營業時間、要不要預約，按「AI 查」。'],
        ai: '「AI 查」每次 1 次（本機檢查不用 AI）',
        tags: ['edit'],
        keywords: ['體檢', '檢查', '公休', '營業時間', '衝突']
      },
      {
        id: 'ai-assistant',
        title: 'AI 助理',
        where: '畫面右下角紫色魔杖按鈕；iPad／電腦行程頁的「AI 助理」',
        what: '一般模式可以問任何旅遊問題、翻譯、推薦交通；全能模式可以直接叫 AI 改行程。',
        notes: [
          '全能模式改行程前會逐筆標出新增、調整、移除，套用後可以「復原修改」。',
          'AI 移除的站可以選擇放進備案。'
        ],
        ai: '每則訊息 1 次',
        tags: ['ai'],
        keywords: ['AI 助理', '聊天', '全能模式', '改行程']
      },
      {
        id: 'discount',
        title: '優惠與票券',
        where: '行程上每一站的優惠圖示；交通段的票券圖示',
        what: '把優惠券、折扣碼存在那一站；交通段可以直接打開綁定的票券圖片。',
        keywords: ['優惠', '折扣', '票券']
      }
    ]
  },
  {
    id: 'guides',
    title: '攻略',
    icon: 'fa-solid fa-book-open',
    route: '/guides',
    intro: '收藏想去的地方：從貼文、影片、網頁匯入，標記想去、已排程、已去過，再一鍵排進行程。',
    features: [
      {
        id: 'guide-cards',
        title: '攻略卡與狀態',
        where: '攻略頁',
        what: '每張卡顯示來源（Instagram、YouTube、網頁）、地點、標籤與筆記；狀態可以在「想去 → 已排程 → 已去過」之間切換。',
        notes: ['iPad／電腦左邊列表可以搜尋、依狀態篩選，右邊看詳細內容、直接寫筆記。'],
        keywords: ['攻略', '收藏', '想去', '已去過']
      },
      {
        id: 'guide-import',
        title: 'AI 智能匯入',
        where: '攻略頁「AI 智能匯入」；或在其他 App 分享到 Easy Trip',
        what: '貼上貼文連結或內容，AI 整理成攻略卡（景點資訊、必看重點、參觀撇步），文字裡混著的網址會自動抓出來。',
        ai: '每次 1 次',
        tags: ['ai', 'edit'],
        keywords: ['匯入', 'Instagram', 'Facebook', '貼文', '分享']
      },
      {
        id: 'guide-add',
        title: '加入行程',
        where: '攻略卡的「加入行程」',
        what: '選要加在哪一天、哪個位置，自動帶入地點與說明，攻略狀態改成「已排程」。',
        notes: ['有開通 AI 時會給「AI 智慧建議」放在哪一天比較順路。'],
        ai: 'AI 智慧建議每次 1 次',
        tags: ['edit'],
        keywords: ['加入行程', '排進行程']
      },
      {
        id: 'guide-images',
        title: '自動配圖',
        where: '打開攻略頁時自動進行；編輯攻略的「從圖庫找圖片」',
        what: '還沒有封面圖的攻略會自動從維基百科和 Wikimedia Commons 找一張，圖上標示出處。',
        notes: ['不用金鑰、不用 AI；查過的會記在這台裝置。'],
        tags: ['edit'],
        keywords: ['圖片', '封面', '維基百科']
      },
      {
        id: 'votes',
        title: '想去池：投票與留言',
        where: '每張攻略卡的「想去」「一定要」；攻略詳細頁的留言',
        what: '每人一票（可改可取消），看得到誰投了；攻略依票數排序（一定要＞想去），也可以留言給旅伴。',
        notes: [
          '只有行程有其他成員，或已經有人投票、留言時才會出現；出現過就一直保留。',
          '只能看、只能記帳的旅伴也能投票和留言。'
        ],
        tags: ['companions'],
        keywords: ['投票', '留言', '想去池', '一定要']
      },
      {
        id: 'pool-plan',
        title: '依票數排進行程',
        where: '攻略頁上方「依票數排進行程」（自己一個人時叫「把想去的排進行程」）',
        what: 'AI 把想去的景點排進現有行程的空檔（一定要的優先、挑順路的那天），先預覽、勾選後才加入。',
        notes: ['排進去的攻略改成「已排程」；排不下的會說明原因。'],
        ai: '每次 1 次',
        tags: ['ai', 'edit'],
        keywords: ['排進行程', '票數', '想去']
      }
    ]
  },
  {
    id: 'accounting',
    title: '記帳與結算',
    icon: 'fa-solid fa-calculator',
    route: '/accounting',
    intro: '旅途中記每一筆花費、看預算還剩多少，最後算出誰該轉多少給誰。',
    features: [
      {
        id: 'expense',
        title: '記一筆',
        where: '記帳頁「記一筆」；今天頁「記一筆」；行程上每一站的記帳圖示',
        what: '填金額、幣別、類別、日期、誰付錢、分給誰（均分或自訂每人金額）。',
        notes: [
          '付款人預設是自己。',
          '自訂分攤的合計要等於總金額才能儲存。',
          '不同幣別會先換算成預設幣別再統計（匯率在「設定 → 偏好」）。'
        ],
        keywords: ['記帳', '新增支出', '分攤', '幣別']
      },
      {
        id: 'expense-stats',
        title: '花費統計與明細',
        where: '記帳頁',
        what: '總支出（含台幣換算）、分類占比、每人平均、我先付了、每日平均；明細可以依分類篩選，每筆顯示付款人與分攤。',
        keywords: ['統計', '圓餅圖', '明細', '平均']
      },
      {
        id: 'snap-receipt',
        title: '拍收據記帳（AI 拍拍）',
        where: '記帳頁「拍收據」；今天頁今日花費旁；更多 →「AI 拍拍」',
        what: 'AI 讀出店名（附中文）、實付金額、幣別、類別、日期，打開記帳視窗讓你確認後儲存。',
        notes: ['付款人預設自己、全員均分；日期不在行程內就用今天。', '這趟沒有的幣別會提醒。'],
        ai: '每張 1 次',
        tags: ['ai'],
        keywords: ['收據', '發票', '拍照', '相機']
      },
      {
        id: 'budget',
        title: '行前預算',
        where: '記帳頁「行前預算」卡',
        what: '設整趟總預算和各類別預算，可以用「行程上每站的費用 × 人數」一鍵帶入預估。顯示已花、還剩、每人約多少，快用完變黃、超支變紅。',
        notes: ['新記一筆讓某類或總預算剛好超支時會跳提醒。', '只能看的旅伴也看得到預算。'],
        tags: ['edit'],
        keywords: ['預算', '超支']
      },
      {
        id: 'settle',
        title: '結算：預覽、結算、已轉帳',
        where: '記帳頁「結算建議」',
        what: '平常看到的是「結算預覽」（大概誰要轉給誰）；大家記完後按「結算」，轉帳清單存起來、所有記帳鎖住，之後逐筆按「已轉帳」。',
        steps: ['確認大家都記完帳。', '按「結算」。', '每轉一筆按「已轉帳」（按錯可以復原）。', '要改帳先「取消結算」，改完再結算一次。'],
        notes: ['有記帳權限的人都能結算、取消結算、標記已轉帳。'],
        tags: ['companions'],
        keywords: ['結算', '分帳', '轉帳', '還錢']
      },
      {
        id: 'pay-accounts',
        title: '收款帳號與快速轉帳',
        where: '記帳頁「結算建議」的收款帳號；登入的人在「設定 → 帳號與同步」填自己的',
        what: '每人最多 5 組（銀行代碼、帳號、付款連結、備註）。每筆建議可以複製帳號、金額，開付款連結，或用分享傳給對方；填 3 位數銀行代碼可顯示 TWQR 轉帳 QR。',
        notes: [
          '自己填的收款帳號會帶到所有共用行程；綁定帳號的旅伴在記帳頁只能看，沒綁定的才在記帳頁代填。',
          '有多組時預設選跟付款人同一家銀行的（標示「同銀行」）。'
        ],
        tags: ['companions'],
        keywords: ['收款', '帳號', 'QR', 'TWQR', '銀行']
      }
    ]
  },
  {
    id: 'checklist',
    title: '準備清單',
    icon: 'fa-solid fa-list-check',
    route: '/checklist',
    intro: '行前準備、行李、退房前要做的事，一項一項勾掉。',
    features: [
      {
        id: 'checklist-basic',
        title: '分類與項目',
        where: '更多 →「清單」；iPad／電腦左側「清單」',
        what: '每個分類一個頁籤（iPad／電腦並排），可以新增分類、新增或刪除項目，上面顯示完成度。',
        notes: ['今天頁的出發倒數任務勾了會同步到「行前準備」。'],
        tags: ['edit'],
        keywords: ['清單', '行李', '待辦', '勾選']
      },
      {
        id: 'checklist-template',
        title: '智慧清單（範本＋AI 再補充）',
        where: '清單頁「智慧清單」',
        what: '依目的地、季節、天數挑好一份建議清單，勾要的加進去；每組可以全選或取消全選。',
        steps: ['按「智慧清單」。', '勾選要的項目（或按群組的全選）。', '想要更貼近這趟行程，按「AI 再補充」，AI 依景點加幾項（標示 AI）。', '按加入。'],
        notes: ['範本本身不用 AI，只有「AI 再補充」會用。'],
        ai: '「AI 再補充」每次 1 次',
        tags: ['edit'],
        keywords: ['範本', '智慧清單', '全選', '建議']
      },
      {
        id: 'checklist-owner',
        title: '誰帶（共用物品分工）',
        where: '清單每一項右邊的「誰帶」',
        what: '共用的東西（吹風機、行動電源、藥品）一組帶一份，點「誰帶」選旅伴，大家就知道誰負責。',
        tags: ['companions', 'edit'],
        keywords: ['誰帶', '分工', '共用物品']
      }
    ]
  },
  {
    id: 'conversation',
    title: '對話（當地語言）',
    icon: 'fa-solid fa-comments',
    route: '/conversation',
    intro: '依目的地語言準備常用句，點一下就唸出來。',
    features: [
      {
        id: 'phrases',
        title: '情境句庫與發音',
        where: '更多 →「對話」',
        what: '依情境分類（過海關、交通、點餐…）的常用句，點喇叭用當地語言唸出來。',
        notes: [
          '語言跟著目的地（設定 → 行程資訊）；日語以外的語言可以按「用 AI 產生常用句」。',
          '語音在「設定 → 偏好」選，只列目的地語言的語音。'
        ],
        ai: '「用 AI 產生常用句」每次 1 次',
        keywords: ['會話', '日語', '發音', '語音', '常用句']
      },
      {
        id: 'translate',
        title: '翻譯與自訂對話',
        where: '對話頁「我的對話」→ 新增',
        what: '輸入中文按「翻譯」得到當地語言，可以先試聽再存成自己的句子；「AI 情境推薦」依情境建議句子。',
        notes: ['沒開通 AI 時，翻譯會改開 Google 翻譯網頁。'],
        ai: '翻譯、情境推薦每次 1 次',
        tags: ['ai'],
        keywords: ['翻譯', '自訂', '情境推薦']
      },
      {
        id: 'snap-menu',
        title: '拍菜單翻譯（AI 拍拍）',
        where: '更多 →「AI 拍拍」→ 拍菜單；今天頁下一站是餐廳時的「拍下來翻譯」',
        what: '菜單、看板、商品說明翻成中文，附價格、補充說明（生食、辣、酒精）與點餐建議，每項可以用當地語言唸出來。',
        ai: '每張 1 次',
        tags: ['ai'],
        keywords: ['菜單', '翻譯', '拍照', '點餐']
      }
    ]
  },
  {
    id: 'booklet',
    title: '旅遊小冊',
    icon: 'fa-solid fa-book',
    route: '/booklet',
    intro: '把整趟行程整理成一本可以列印、存 PDF、分享的小冊。',
    features: [
      {
        id: 'booklet-make',
        title: '做一本小冊',
        where: '更多 →「旅遊小冊」',
        what: '每日行程、景點攻略、預算總覽、準備清單、交通票券整理成一份文件；有三種版型、五組顏色。',
        steps: ['選「自動」（有資料的章節自動勾）或「自訂章節」。', '挑版型和顏色，下面即時預覽。', '按列印，在列印視窗選「另存為 PDF」。'],
        notes: ['「隱私模式」隱藏金額與個人筆記，適合給不是旅伴的人看。', '攻略可以放獨立章節，或放在每天行程的最後。'],
        keywords: ['小冊', 'PDF', '列印', '分享']
      }
    ]
  },
  {
    id: 'sharing',
    title: '登入、同步與旅伴',
    icon: 'fa-solid fa-user-group',
    intro: '用 Google 登入後手機、iPad、電腦同步；邀請旅伴一起編行程、記帳。',
    features: [
      {
        id: 'login-sync',
        title: 'Google 登入與跨裝置同步',
        where: '設定 →「帳號與同步」',
        what: '登入後行程同步到所有裝置，別台的修改會即時出現；沒網路也能改，連上後自動上傳。',
        notes: [
          '第一次登入會列出這台裝置的行程，勾選要上傳的（上傳前會在本機留備份）。',
          '沒改過的範例行程不會上傳。',
          '可以刪除雲端行程（擁有者），也可以刪除整個帳號；本機行程會保留。'
        ],
        tags: ['login', 'setup'],
        keywords: ['登入', '同步', '雲端', 'Google', '刪除帳號']
      },
      {
        id: 'invite',
        title: '邀請旅伴、權限',
        where: '設定 →「成員與邀請」',
        what: '擁有者產生邀請連結（1／7／30 天有效）或 QR Code 傳給旅伴，對方用 Google 登入就加入。每位成員有「可編輯行程」「可記帳」兩個開關，兩個都關就是只能檢視。',
        notes: [
          '沒有編輯權限時，畫面左下角會顯示「共用行程：只能記帳／只能檢視」。',
          '成員可以自己退出；擁有者可以移除成員、作廢連結。'
        ],
        tags: ['login'],
        keywords: ['邀請', '共用', '成員', '權限', 'QR']
      },
      {
        id: 'who-am-i',
        title: '「我是哪一位」：旅伴和帳號連動',
        where: '加入共用行程時；之後在「設定 → 成員與邀請」改',
        what: '從旅伴名單選自己是哪一位（名單沒有可以用自己的名字新增）。連動後記帳的「誰付錢」預設是自己，收款帳號也會自動帶入。',
        notes: ['旅伴用固定 ID 對應，改名不會讓記帳對不上。', '綁定後只有本人能改自己的名字。'],
        tags: ['login', 'companions'],
        keywords: ['旅伴', '綁定', '我是誰', '改名']
      }
    ]
  },
  {
    id: 'ai',
    title: 'AI 功能與次數',
    icon: 'fa-solid fa-wand-magic-sparkles',
    intro: '有魔杖圖示的按鈕才會用到 AI。沒開通 AI 時這些按鈕會自動藏起來，其他功能照常能用。',
    features: [
      {
        id: 'ai-enable',
        title: '開通 AI：邀請碼或自己的金鑰',
        where: '設定 →「AI 助手」',
        what: '登入後輸入邀請碼（或點管理者傳的邀請連結）就能用 App 提供的 AI；也可以填自己的 Google AI Studio 金鑰，填了就優先用自己的。',
        notes: [
          'App 提供的 AI 每人每天有次數上限（預設 50 次），台灣時間午夜歸零；設定頁顯示「今天已用 N 次」。',
          'AI 呼叫失敗不扣次數。',
          '「Google 即時搜尋」開關可以關掉以省免費版額度。'
        ],
        tags: ['login', 'setup'],
        keywords: ['AI', '邀請碼', 'API Key', '金鑰', '次數', '上限']
      },
      {
        id: 'ai-admin',
        title: '管理者：邀請碼與用量',
        where: '設定 →「AI 助手」（管理者才看得到）',
        what: '產生邀請碼（人數、有效天數、每人上限）、分享邀請連結、作廢邀請碼、查看每個人今天的用量、調整上限或停用。',
        tags: ['login', 'setup'],
        keywords: ['管理者', '邀請碼', '用量']
      }
    ]
  },
  {
    id: 'settings',
    title: '設定',
    icon: 'fa-solid fa-gear',
    intro: '手機：更多 → 設定；iPad／電腦：左下角「設定」。分成「這趟行程」「共用」「App」三組。',
    features: [
      {
        id: 'trip-info',
        title: '行程資訊：目的地、日期、旅伴、幣別',
        where: '設定 →「行程資訊」',
        what: '行程名稱、出發日、目的地國家與城市、旅伴名單、幣別。',
        notes: [
          '選目的地會自動加上當地幣別並設成預設；AI、對話語言、倒數任務都跟著目的地。',
          '沒設定目的地的舊行程一律當成日本。'
        ],
        tags: ['edit'],
        keywords: ['目的地', '國家', '旅伴', '幣別', '出發日']
      },
      {
        id: 'passes',
        title: '交通票券',
        where: '設定 →「交通票券」',
        what: '存周遊券、一日券的名稱、效期、票券照片；行程上的交通段可以綁定票券，在交通詳情直接打開。',
        notes: ['照片會自動縮小（長邊 1600px）。'],
        tags: ['edit'],
        keywords: ['票券', '周遊券', 'JR Pass']
      },
      {
        id: 'prefs',
        title: '偏好：匯率、地圖樣式、語音',
        where: '設定 →「偏好」',
        what: '「1 預設幣別 = ? TWD」匯率、地圖樣式（簡潔淺色、明亮、彩色街道、OSM 標準）、對話用的語音。',
        keywords: ['匯率', '地圖樣式', '語音']
      },
      {
        id: 'push',
        title: '旅途提醒（推播通知）',
        where: '設定 →「旅途提醒」',
        what: '旅途中的早安提醒（7:30 天氣與第一站）、每站出門前提醒（10–30 分鐘前，附上要搭的車）、晚上回顧（21:30）。點通知直接打開「今天」。',
        notes: ['依目的地時區排，改行程會自動更新。', 'iPhone 要先加到主畫面（iOS 16.4 以上）。'],
        tags: ['login', 'setup'],
        keywords: ['通知', '推播', '提醒']
      },
      {
        id: 'backup-data',
        title: '備份與資料',
        where: '設定 →「備份與資料」',
        what: '匯出行程備份（.json）、從檔案或文字匯入、載入範例行程、清空資料；「AI 行程轉換助手」給你一段指令，貼到 ChatGPT／Gemini 把 Excel 行程或想法轉成可匯入的格式。',
        notes: ['AI 行程轉換助手是複製指令到外部 AI，不用這裡的 AI 次數。', 'AI 金鑰只存在這台裝置，不會寫進備份檔。'],
        keywords: ['備份', '匯出', '匯入', 'JSON', 'Excel', '清空']
      },
      {
        id: 'help-page',
        title: '使用說明（這一頁）',
        where: '手機：更多 →「使用說明」；iPad／電腦：導覽列「使用說明」；設定清單最下面',
        what: '每個功能在哪、怎麼用、要注意什麼、會不會用到 AI。上面可以搜尋，也可以只看用到 AI 或有旅伴才出現的功能。',
        keywords: ['說明', '教學', '幫助', 'help']
      }
    ]
  }
]

/** 所有功能攤平，附上所屬章節 */
export function allHelpFeatures(): Array<HelpFeature & { sectionId: string; sectionTitle: string }> {
  return HELP_SECTIONS.flatMap(s => s.features.map(f => ({ ...f, sectionId: s.id, sectionTitle: s.title })))
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '')

/** 搜尋：標題、入口、說明、步驟、注意事項、關鍵字都比對；空字串回傳全部 */
export function matchesHelp(f: HelpFeature, q: string): boolean {
  const query = norm(q)
  if (!query) return true
  const hay = norm([f.title, f.where, f.what, f.ai || '', ...(f.steps || []), ...(f.notes || []), ...(f.keywords || [])].join('|'))
  return query.split(/[,，、]/).filter(Boolean).every(part => hay.includes(part))
}
