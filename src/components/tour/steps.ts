/** 進 App 後的實際導覽：每一步去哪一頁、圈哪裡、說什麼。
 * at 是元件上的 data-tour 名稱，第一個是主角（說明卡靠著它），其他是順便亮起來的按鈕。
 * 畫面上找不到主角就跳過這一步（例如那天沒有行程、沒有攻略）。 */
export type TourPart = 'plan' | 'go' | 'collect'
export interface TourStep {
  id: string
  part: TourPart
  route: string
  /** 網址的 ?tab= */
  tab?: string
  /** 行程頁先翻到有地點類型的那一天（第一天常常只有交通和住宿） */
  kindDay?: boolean
  /** 主角比畫面高時，捲到看得到下半部 */
  end?: boolean
  /** 先按這個 data-tour（只用來切分頁，不能是會改資料的按鈕） */
  tap?: string
  at: string[]
  title: string
  text: string
  /** iPad、電腦的操作不一樣時 */
  tablet?: string
  /** iPad 橫放、電腦：導覽在左邊整排，沒有「更多」 */
  wide?: { title?: string; text: string }
}

/** 三段，說明卡上面可以直接跳 */
export const TOUR_PARTS: { id: TourPart; label: string }[] = [
  { id: 'plan', label: '排行程' }, { id: 'go', label: '出門用' }, { id: 'collect', label: '收集' },
]

const BOOK = { part: 'collect', route: '/passport', tab: 'collect' } as const

export const TOUR_STEPS: TourStep[] = [
  { id: 'trip', part: 'plan', route: '/', at: ['trip'], title: '這是你的行程', text: '點名稱可以換一趟，或開一趟新的。', tablet: '名稱和預估花費在這裡。換一趟或開新的，在「更多 → 我的行程」。', wide: { text: '點名稱可以換一趟，或開一趟新的。' } },
  { id: 'days', part: 'plan', route: '/', at: ['days'], title: '一天一頁', text: '點日期，或按著左右滑，一天一天看。想改成顯示 Day 1、Day 2，按上面那排的「⋯」。', tablet: '點日期看那一天。最後面的＋，可以多加一天。' },
  { id: 'event', part: 'plan', route: '/', at: ['event'], title: '一張卡片就是一站', text: '點開有怎麼去、票券、記帳、編輯。往右滑是「到了」，往左滑可以記一筆。按住不放，拖到想要的順序。', tablet: '點一張看細節、導航、編輯。按住右上角的六個點，拖到想要的順序。' },
  { id: 'kind', part: 'plan', route: '/', kindDay: true, at: ['kind'], title: '這一站是什麼地方', text: '點開一站就看得到。神社、市場、溫泉會自動標好，之後圖鑑就照這個收集。標錯了，點一下就能改。', tablet: '神社、市場、溫泉會自動標好，之後圖鑑就照這個收集。標錯了，點開那一站再改。' },
  { id: 'transport', part: 'plan', route: '/', at: ['transport'], title: '中間接的是交通', text: '點一下就展開每一段：搭什麼、幾點、幾號月台。有票券的，旁邊按了就能出示。', tablet: '搭什麼、幾點出發都寫在這。點一下看完整路線，也能改。' },
  { id: 'add', part: 'plan', route: '/', at: ['add'], title: '想多加一站', text: '按這裡加在最後面。想插在中間，點開前一站，按「在這站後面加一站」。', tablet: '按這個＋，新增一站。' },
  { id: 'check', part: 'plan', route: '/', at: ['check'], title: '排完按一下「體檢」', text: '點這排的「⋯」就有預訂、體檢、省錢和備案。體檢會找出時間撞到、交通來不及、走太遠的地方，很多可以一鍵修好。', tablet: '找出時間撞到、交通來不及、走太遠的地方，很多可以一鍵修好。裡面的「省錢」會算周遊券划不划算。' },
  { id: 'guides', part: 'plan', route: '/guides', at: ['votes', 'nav:/guides'], title: '想去的先收在「攻略」', text: '按「想去」投票，一起去的旅伴也看得到。決定了再排進行程。' },
  // 沒設定雲端時沒有這個選項，會跳過
  { id: 'claude', part: 'plan', route: '/plan', at: ['claude'], title: '也能跟 Claude 聊著排', text: '想開新的一趟，按「我的行程 → 新增行程」就會到這裡。複製一句話貼給 Claude，聊好整趟會送回來，你看過、按「建立行程」才會有。不算 App 的 AI 次數。' },

  { id: 'checklist', part: 'go', route: '/checklist', at: ['checklist', 'nav:/checklist'], title: '行李用「智慧清單」', text: '照目的地、季節和天數列好要帶什麼，勾一勾就加進來。' },
  { id: 'book', part: 'go', route: '/booklet', at: ['book', 'nav:/booklet'], title: '出發前印一本「口袋書」', text: '印一張 A4，折一折就是八頁小書，手機沒電也看得到行程。在「更多 → 口袋書」。', wide: { text: '印一張 A4，折一折就是八頁小書，手機沒電也看得到行程。左邊那排的「口袋書」就是這裡。' } },
  { id: 'today', part: 'go', route: '/today', at: ['today', 'nav:/today'], title: '出門看「今天」就好', text: '出發前提醒你還差什麼。旅途中一站一張卡片，看下一站和幾點該出門。到了按「到了」，會記下時間、收集貼紙。下面那排小工具，可以約集合、抽晚餐。' },
  { id: 'phrase', part: 'go', route: '/conversation', at: ['phrase', 'nav:/conversation'], title: '不會說，就給店員看', text: '點餐、問路、購物的常用句都有，按喇叭會唸出來。' },
  { id: 'accounting', part: 'go', route: '/accounting', at: ['expense', 'nav:/accounting'], title: '花了錢就「記一筆」', text: '選誰付的、分給誰，最後自動算好誰該給誰。' },
  // 只有手機有這顆按鈕，iPad、電腦會跳過
  { id: 'quick', part: 'go', route: '/', at: ['quick'], title: '點我，常用的都在這', text: '點一下會打開五個快速動作：記一筆、到了、出示票券……想放什麼，按「自訂」自己換。' },
  { id: 'more', part: 'go', route: '/', at: ['more'], title: '其他都收在「更多」', text: '照出門用、帶出去、留作紀念分好了，找不到就按放大鏡「找東西」。想和旅伴玩「祕密行動」，先到「設定 → 行程資訊」打開。', tablet: '照出門用、帶出去、留作紀念分好了，找不到就按裡面的「找東西」。想和旅伴玩「祕密行動」，先到「設定 → 行程資訊」打開。', wide: { title: '其他都在左邊這排', text: '往下捲還有，找不到就按左下角的「找東西」。想和旅伴玩「祕密行動」，先到「設定 → 行程資訊」打開。' } },

  { ...BOOK, id: 'passport', at: ['passport', 'nav:/passport'], title: '收集都在「旅行護照」', text: '「旅程」是去過的每一趟，「圖鑑」收貼紙，「印章盒」放自己做的印章。這裡先用範例給你看。' },
  { ...BOOK, id: 'sticker', tap: 'co-kind', at: ['sticker', 'co-kind', 'co-food'], title: '去過就有一張貼紙', text: '20 種地點、12 種美食，貼紙上寫著店名和日期。同一種去越多次，外框會從銀框、金框升到星空框。' },
  { ...BOOK, id: 'ach', tap: 'co-ach', at: ['ach', 'co-ach'], title: '還有 36 張成就貼紙', text: '像是鐵道迷、早起的鳥、賞楓、賞雪。灰色的還沒拿到，點一下看條件和還差多少。' },
  { ...BOOK, id: 'almost', at: ['almost'], title: '快拿到的會排在這', text: '排下一趟時看一眼，順路就能多收一張。' },
  { ...BOOK, id: 'map', tap: 'co-map', end: true, at: ['map', 'co-map'], title: '去過的縣市會上色', text: '有台灣、日本、韓國三張地圖，去越多趟顏色越深。點一下，看是哪幾趟去的。' },
  { id: 'wardrobe', part: 'collect', route: '/wardrobe', at: ['wardrobe'], title: '收集越多，我穿越多', text: '圖鑑會解鎖裝扮和背景，貼紙和成就還能換點數，拿來換生活服裝。選單裡的「阿琵的衣櫃」就是這裡。' },
  { id: 'stamp', part: 'collect', route: '/passport', tab: 'stamps', at: ['stamp'], title: '把照片做成印章', text: '選一張塔、城或鳥居的照片，就會變成線條印章，可以加上地名和日期。照片不會上傳。' },
  { id: 'journal', part: 'collect', route: '/journal', at: ['journal'], title: '最後貼進「旅行手札」', text: '每一趟都有一本。收集到的貼紙、印章、照片、車票都能貼，不知道怎麼排，就按「紙張」裡的「自動排這一頁」。' },
]
