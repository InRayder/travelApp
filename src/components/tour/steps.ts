/** 進 App 後的實際導覽：每一步去哪一頁、圈哪裡、說什麼。
 * at 是元件上的 data-tour 名稱，第一個是主角（說明卡靠著它），其他是順便亮起來的導覽按鈕。
 * 畫面上找不到主角就跳過這一步（例如那天沒有行程、沒有攻略）。 */
export interface TourStep {
  id: string
  route: string
  at: string[]
  title: string
  text: string
  /** iPad、電腦的操作不一樣時 */
  tablet?: string
  /** iPad 橫放、電腦：導覽在左邊整排，沒有「更多」 */
  wide?: { title?: string; text: string }
}

export const TOUR_STEPS: TourStep[] = [
  { id: 'trip', route: '/', at: ['trip'], title: '這是你的行程', text: '點名稱可以換一趟，或開一趟新的。', tablet: '名稱和預估花費在這裡。換一趟或開新的，在「更多 → 我的行程」。', wide: { text: '點名稱可以換一趟，或開一趟新的。' } },
  { id: 'days', route: '/', at: ['days'], title: '一天一頁', text: '點日期看那一天。最後面的＋，可以多加一天。' },
  { id: 'event', route: '/', at: ['event'], title: '一張卡片就是一站', text: '下面的按鈕可以開地圖、記帳、編輯。按住右上角的六個點，拖到想要的順序。', tablet: '點一張看細節、導航、編輯。按住右上角的六個點，拖到想要的順序。' },
  { id: 'transport', route: '/', at: ['transport'], title: '中間接的是交通', text: '搭什麼、幾點出發都寫在這。點一下看完整路線，也能改。' },
  { id: 'add', route: '/', at: ['add'], title: '想多加一站', text: '點左邊的時間軸，會跑出這個＋，新的一站就插在這裡。', tablet: '按這個＋，新增一站。' },
  { id: 'check', route: '/', at: ['check'], title: '排完按一下「體檢」', text: '幫你找出時間撞到、交通來不及的地方。' },
  { id: 'guides', route: '/guides', at: ['votes', 'nav:/guides'], title: '想去的先收在「攻略」', text: '按「想去」投票，一起去的旅伴也看得到。決定了再排進行程。' },
  { id: 'today', route: '/today', at: ['today', 'nav:/today'], title: '出門看「今天」就好', text: '出發前提醒你還差什麼。旅途中告訴你下一站去哪、幾點該出門。' },
  { id: 'accounting', route: '/accounting', at: ['expense', 'nav:/accounting'], title: '花了錢就「記一筆」', text: '選誰付的、分給誰，最後自動算好誰該給誰。' },
  { id: 'more', route: '/', at: ['more'], title: '其他都收在「更多」', text: '清單、對話、旅行手札、旅行護照都在裡面。忘了怎麼用，就看「使用說明」。', tablet: '會話、旅行手札、旅行護照都在裡面。忘了怎麼用，就看「使用說明」。', wide: { title: '其他都在左邊這排', text: '清單、會話、旅行手札、旅行護照，往下捲還有。忘了怎麼用，就看「使用說明」。' } },
]
