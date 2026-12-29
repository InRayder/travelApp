/**
 * 「昨天的旅人」的信：每晚猜他身上一樣東西，三封信各藏一條線索。
 * fit 是符合這句話的東西；三條湊起來只剩一個答案，少一條會剩兩個以上（出題在 utils/solo.ts，測試會檢查）。
 * 句子要在哪個城市都說得通，也不能直接講出答案。w 是揭曉時的說明。
 */
export type SoloSlot = 'hat' | 'neck' | 'body' | 'back' | 'feet'
/** skip：算不算很難說的東西（粉紅算不算紅），用到這句話時不會出現在選項裡 */
export interface SoloClue { t: string; w: string; fit: string[]; skip?: string[] }
export interface SoloPart { s: SoloSlot; /** 題目 */ ask: string; /** 名稱 */ n: string; /** 量詞 */ one: string; items: string[]; clues: SoloClue[] }

export const SOLO_PARTS: SoloPart[] = [
  {
    s: 'hat', ask: '他戴哪一頂帽子？', n: '帽子', one: '頂', items: ['bamboo', 'knit', 'sailor', 'beret', 'cap', 'bucket', 'wizhat', 'chef', 'nightcap'],
    clues: [
      { t: '中午太陽好大。我把帽子前面往下一壓，剛好遮住眼睛。', w: '前面有帽簷可以壓', fit: ['bamboo', 'cap', 'bucket', 'wizhat'] },
      { t: '中午太陽好大。旁邊的人把帽子往下一壓就好，我壓不到東西，只好舉手遮著眼睛，看起來像在跟每個人敬禮。', w: '沒有帽簷可以壓', fit: ['knit', 'sailor', 'beret', 'chef', 'nightcap'] },
      { t: '我在水邊站了一下。水是藍的，對面的招牌是藍的，連我的帽子上也有藍色。三個藍色湊在一起，我覺得今天會很順。', w: '帽子上有藍色', fit: ['knit', 'sailor', 'cap', 'nightcap'], skip: ['wizhat'] },
      { t: '有個小孩在玩找藍色的遊戲，看到什麼藍的就喊。他看了看我的帽子，搖搖頭走掉了。', w: '帽子上沒有藍色', fit: ['bamboo', 'beret', 'bucket', 'chef'], skip: ['wizhat'] },
      { t: '晚上抬頭找星星，雲太厚，一顆都沒有。沒關係，我的帽子上就有。', w: '帽子上有星星', fit: ['cap', 'nightcap', 'wizhat'] },
      { t: '路邊有人賣星星貼紙，說我的帽子上就缺這個。我想了想，還是沒有買。', w: '帽子上沒有星星', fit: ['bamboo', 'knit', 'sailor', 'beret', 'bucket', 'chef'] },
      { t: '小店的門好矮。我明明有低頭，帽子最尖的地方還是先撞到門框。', w: '帽子頂端是尖的', fit: ['bamboo', 'wizhat'], skip: ['nightcap'] },
      { t: '忽然下了一點小雨。帽子一整圈都有邊，雨從旁邊滴下來，臉和脖子都沒濕。', w: '帽簷有一整圈', fit: ['bamboo', 'bucket', 'wizhat'] },
      { t: '排隊的時候，後面的小孩一直想摸我帽子上那顆圓圓的球。我蹲下來，讓他摸了兩下。', w: '帽子上有一顆球', fit: ['knit', 'nightcap'] },
      { t: '碼頭停了一艘船。大家一直跑去問一個戴帽子的人幾點開船。他們從我旁邊走過去，看都沒看我一眼。', w: '沒有人把他當成船員', fit: ['bamboo', 'knit', 'beret', 'cap', 'bucket', 'wizhat', 'chef', 'nightcap'] },
      { t: '一家餐廳的客人探頭出來找廚師。我站得最近，可是他看了我的帽子一眼，又把頭縮回去了。', w: '沒有人把他當成廚師', fit: ['bamboo', 'knit', 'sailor', 'beret', 'cap', 'bucket', 'wizhat', 'nightcap'] },
      { t: '有人問我是不是在這附近上班。大概是我的帽子，看起來像工作時戴的。', w: '像工作時戴的帽子', fit: ['sailor', 'chef'] },
      { t: '樹下有人在畫畫，戴著一頂貝雷帽。我也想要一頂，我這頂畫起畫來就不太像。', w: '不是貝雷帽', fit: ['bamboo', 'knit', 'sailor', 'cap', 'bucket', 'wizhat', 'chef', 'nightcap'] },
      { t: '草叢裡有一隻綠色的蟲跳到我肩上。還好不是跳到帽子上，兩個顏色差很多，我一定馬上看到牠。', w: '帽子不是綠色的', fit: ['bamboo', 'knit', 'sailor', 'beret', 'cap', 'wizhat', 'chef', 'nightcap'] },
      { t: '有人在發尖尖的魔法帽給小朋友。他問我要不要換一頂，我說我的跟那個差好多，換換看也好。', w: '不是魔法帽', fit: ['bamboo', 'knit', 'sailor', 'beret', 'cap', 'bucket', 'chef', 'nightcap'] },
      { t: '店裡掛著一頂竹子編的帽子，拿起來好輕。我把自己的放在旁邊比，我的不是編的。', w: '不是竹子編的', fit: ['knit', 'sailor', 'beret', 'cap', 'bucket', 'wizhat', 'chef', 'nightcap'] },
      { t: '有個阿姨看著我的帽子問，手織的嗎？不是問我，是問我旁邊那個人。', w: '不是毛線織的', fit: ['bamboo', 'sailor', 'beret', 'cap', 'bucket', 'wizhat', 'chef', 'nightcap'] },
    ],
  },
  {
    s: 'neck', ask: '他脖子上掛什麼？', n: '脖子上', one: '樣', items: ['scarf', 'omamori', 'lei', 'camera', 'bow', 'bandana'],
    clues: [
      { t: '路口的紅燈好久。紅燈、紅招牌，還有我脖子上的紅色，三個排成一排。', w: '脖子上的東西有紅色', fit: ['scarf', 'omamori', 'lei'] },
      { t: '有個小孩在玩找紅色的遊戲，看到什麼紅的就喊。他看了看我脖子上，一點紅色都沒有，就走掉了。', w: '脖子上的東西沒有紅色', fit: ['camera', 'bow', 'bandana'] },
      { t: '吃飯時沾到了醬油。我把脖子上的拆下來，用水搓一搓，晾一下就乾淨了。', w: '是布做的，可以洗', fit: ['scarf', 'bow', 'bandana'] },
      { t: '忽然下雨了。我先用手護著脖子上的東西，它不是毛巾，濕了會壞。', w: '不能碰水', fit: ['omamori', 'lei', 'camera'] },
      { t: '快遲到了，我用跑的。脖子上那樣東西一直晃，咚咚咚敲著我的胸口。', w: '掛著，會晃來晃去', fit: ['omamori', 'camera'] },
      { t: '雨剛開始下，地上一點一點的。我低頭看，我脖子上本來就是一點一點的。', w: '上面有點點', fit: ['bow', 'bandana'] },
      { t: '老闆拿了一塊點點的布給我看，說我脖子上那個沒有花樣，配這個正好。', w: '上面沒有點點', fit: ['scarf', 'omamori', 'lei', 'camera'] },
      { t: '有人請我幫他拍照。我說好，不過要用你的，我身上沒有能拍照的東西。', w: '身上沒有相機', fit: ['scarf', 'omamori', 'lei', 'bow', 'bandana'] },
      { t: '一隻蝴蝶繞著我飛了一圈，停到旁邊的花上去了。大概是發現我身上沒有花。', w: '身上沒有花', fit: ['scarf', 'omamori', 'camera', 'bow', 'bandana'] },
      { t: '看到有人在賣保平安的小袋子。我摸摸脖子，正好還缺一個。', w: '還沒有御守', fit: ['scarf', 'lei', 'camera', 'bow', 'bandana'] },
      { t: '餐廳裡打領結的都是服務生。大家招手點菜的時候，沒有人看我。', w: '沒有打領結', fit: ['scarf', 'omamori', 'lei', 'camera', 'bandana'] },
      { t: '公園裡到處都是綠色。我從頭看到腳，自己脖子上一點綠色都沒有。', w: '脖子上沒有綠色', fit: ['scarf', 'omamori', 'lei', 'camera', 'bow'] },
      { t: '晚上風好冷。旁邊的人把圍巾多繞了一圈，我只能把肩膀縮起來。', w: '沒有圍巾可以繞', fit: ['omamori', 'lei', 'camera', 'bow', 'bandana'] },
    ],
  },
  {
    s: 'body', ask: '他穿哪一件衣服？', n: '衣服', one: '件', items: ['stripe', 'plaid', 'aloha', 'hoodie', 'raincoat', 'denim', 'puffer'],
    clues: [
      { t: '今天的天空很藍。有人說，我整件衣服就像從天上剪下來的。', w: '整件是藍色的', fit: ['denim', 'puffer'], skip: ['aloha'] },
      { t: '飄了一點小雨。衣服後面就有帽子，往頭上一拉，繼續走。', w: '衣服有連帽', fit: ['hoodie', 'raincoat'] },
      { t: '飄了一點小雨。旁邊的人把衣服上的帽子拉起來，我摸摸背後，什麼都沒有。', w: '衣服沒有連帽', fit: ['stripe', 'plaid', 'aloha', 'denim', 'puffer'] },
      { t: '有人說我的衣服好熱鬧，遠遠就看到了。大概是花樣多。', w: '衣服有花樣', fit: ['stripe', 'plaid', 'aloha'] },
      { t: '賣徽章的人說，我的衣服只有一個顏色，太素了，別一個上去剛好。', w: '衣服是素的', fit: ['hoodie', 'raincoat', 'denim', 'puffer'] },
      { t: '有一顆扣子鬆了，差點掉在路上。我把它轉緊，今天要記得看著它。', w: '衣服有扣子', fit: ['plaid', 'aloha', 'raincoat', 'denim'] },
      { t: '店裡好熱，我想把衣服脫掉。它只能從頭上往上拉，頭髮都亂了。', w: '要從頭上套', fit: ['stripe', 'hoodie'] },
      { t: '晚上一吹風我就後悔了，這件太薄。旁邊的人穿得好暖。', w: '衣服薄薄的', fit: ['stripe', 'plaid', 'aloha'] },
      { t: '雨越下越大。穿雨衣的人慢慢走，我用跑的，還是全濕了。', w: '穿的不是雨衣', fit: ['stripe', 'plaid', 'aloha', 'hoodie', 'denim', 'puffer'] },
      { t: '花圃前面有人在找跟自己衣服一樣的花。我不用找，我的衣服上沒有花。', w: '衣服上沒有花', fit: ['stripe', 'plaid', 'hoodie', 'raincoat', 'denim', 'puffer'] },
      { t: '早餐店的桌布是格子的。還好我今天沒穿格子，不然會跟桌子分不出來。', w: '不是格子', fit: ['stripe', 'aloha', 'hoodie', 'raincoat', 'denim', 'puffer'] },
      { t: '過斑馬線的時候，前面的人穿著橫條紋，差點看不見他。我就沒有這個問題。', w: '不是條紋', fit: ['plaid', 'aloha', 'hoodie', 'raincoat', 'denim', 'puffer'] },
      { t: '舊衣店的老闆說，牛仔布越穿越好看。可惜我今天穿的不是。', w: '不是牛仔布', fit: ['stripe', 'plaid', 'aloha', 'hoodie', 'raincoat', 'puffer'] },
      { t: '電車上很擠。穿羽絨衣的人像一顆氣球，卡在門邊。我側個身就過去了。', w: '穿的不是羽絨衣', fit: ['stripe', 'plaid', 'aloha', 'hoodie', 'raincoat', 'denim'] },
    ],
  },
  {
    s: 'back', ask: '他背後是什麼？', n: '背後', one: '樣', items: ['pack', 'cape', 'uchiwa', 'daypack', 'lifepack', 'lingqi'],
    clues: [
      { t: '買了一盒點心，往背後一塞就好，兩隻手還是空的。', w: '可以裝點心', fit: ['pack', 'daypack'] },
      { t: '買了一盒點心。我背後的東西放不進去，只好一路用手拿著。', w: '不能裝點心', fit: ['cape', 'uchiwa', 'lifepack', 'lingqi'] },
      { t: '走進樹林裡，後面的人說差點找不到我。我背後的顏色，跟葉子一模一樣。', w: '背後的東西是綠色的', fit: ['cape', 'daypack'] },
      { t: '我躺在草地上休息。起來的時候，馬上就看到背後那樣東西放在哪裡，它跟草的顏色差很多。', w: '背後的東西不是綠色的', fit: ['pack', 'uchiwa', 'lifepack', 'lingqi'] },
      { t: '橋上風好大。我背後的東西一直飄起來，啪啦啪啦響。', w: '會被風吹得飄起來', fit: ['cape', 'lingqi'] },
      { t: '橋上風好大，旁邊的旗子都飄起來了。我背後的東西一動也不動。', w: '不會被風吹起來', fit: ['pack', 'uchiwa', 'daypack', 'lifepack'] },
      { t: '走到一半，肩膀上的帶子鬆了。我停下來把兩邊拉緊，再繼續走。', w: '有兩條肩帶', fit: ['pack', 'daypack', 'lifepack'] },
      { t: '上電車時，廣播說請把背包背在前面。大家都在動，只有我不用。', w: '背的不是背包', fit: ['cape', 'uchiwa', 'lingqi'] },
      { t: '好熱。旁邊的人從背後抽出一把大扇子，搧得好舒服。我只能用手。', w: '沒有扇子', fit: ['pack', 'cape', 'daypack', 'lifepack', 'lingqi'] },
      { t: '有個小孩指著我們這邊喊太空人！我轉身給他看背後，他說，不是你。', w: '不像太空人', fit: ['pack', 'cape', 'uchiwa', 'daypack', 'lingqi'] },
      { t: '天黑了。穿深藍色的人站在路邊，幾乎看不見。我背後的東西不是深藍色，走起來比較放心。', w: '背後的東西不是深藍色', fit: ['cape', 'uchiwa', 'daypack', 'lifepack', 'lingqi'] },
      { t: '坐下來吃飯時，隔壁的人要先把披風撩到旁邊。我直接就坐下了。', w: '沒有披風', fit: ['pack', 'uchiwa', 'daypack', 'lifepack', 'lingqi'] },
      { t: '旁邊有人背著一個小小的綠色背包，拉鍊沒拉好。我提醒他，順便摸摸自己背後，我的沒有拉鍊。', w: '背後的東西沒有拉鍊', fit: ['cape', 'uchiwa', 'lifepack', 'lingqi'] },
      { t: '路邊插著一整排三角旗。小朋友跑來看我背後有沒有，我說沒有喔。', w: '沒有三角旗', fit: ['pack', 'cape', 'uchiwa', 'daypack', 'lifepack'] },
    ],
  },
  {
    s: 'feet', ask: '他穿哪一雙鞋？', n: '鞋子', one: '雙', items: ['slip', 'boots', 'geta', 'moonboots', 'sneaker', 'bunny', 'zori'],
    clues: [
      { t: '這家店要脫鞋。我腳一抽就好了，連蹲下去都不用。', w: '腳一抽就能脫', fit: ['slip', 'geta', 'bunny', 'zori'] },
      { t: '這家店要脫鞋。我蹲在門口弄了好久，後面排了三個人。', w: '不好脫', fit: ['boots', 'moonboots', 'sneaker'] },
      { t: '門口有一個大紅色的郵筒。我站在旁邊，發現自己的鞋上也有一樣的紅。', w: '鞋上有大紅色', fit: ['geta', 'sneaker', 'zori'] },
      { t: '走過一條大紅色的地毯。我低頭看，自己的鞋上找不到一樣的顏色。', w: '鞋上沒有大紅色', fit: ['slip', 'boots', 'moonboots', 'bunny'] },
      { t: '小路旁邊的草有點高。還好我的鞋筒也高，走過去一點都不癢。', w: '鞋筒很高', fit: ['boots', 'moonboots'] },
      { t: '小路旁邊的草有點高，刺得我的腳踝癢癢的。', w: '鞋子沒有蓋住腳踝', fit: ['slip', 'geta', 'sneaker', 'bunny'], skip: ['zori'] },
      { t: '走了一整天，腳背上曬出一條印子。洗澡的時候才發現。', w: '腳背會曬到太陽', fit: ['slip', 'geta'], skip: ['zori'] },
      { t: '踩進一個好深的水坑，整隻腳都濕了。穿雨鞋的人從旁邊走過去，看了我一眼。', w: '穿的不是雨鞋', fit: ['slip', 'geta', 'moonboots', 'sneaker', 'bunny', 'zori'] },
      { t: '有個小孩指著地上喊兔子！我也低頭找，原來是在說旁邊那個人的鞋。', w: '不是兔子拖鞋', fit: ['slip', 'boots', 'geta', 'moonboots', 'sneaker', 'zori'] },
      { t: '有人好心提醒我鞋帶掉了。我低頭看，我的鞋根本沒有鞋帶。', w: '沒有鞋帶', fit: ['slip', 'boots', 'geta', 'moonboots', 'bunny', 'zori'] },
      { t: '後面有人走路喀喀喀的，聽起來是木頭鞋。我回頭看他，我自己的鞋沒有聲音。', w: '不是木屐', fit: ['slip', 'boots', 'moonboots', 'sneaker', 'bunny', 'zori'] },
      { t: '路邊有位伯伯在編草鞋，問我要不要換一雙。我說好啊，我還沒穿過草編的。', w: '不是草編的', fit: ['slip', 'boots', 'geta', 'moonboots', 'sneaker', 'bunny'] },
      { t: '櫥窗裡有一雙太空人的靴子。看起來好重，還好我的不是那種。', w: '不是太空靴', fit: ['slip', 'boots', 'geta', 'sneaker', 'bunny', 'zori'] },
      { t: '巷口的店在賣藍白拖。我試穿了一下，比我腳上這雙涼快多了。', w: '不是藍白拖', fit: ['boots', 'geta', 'moonboots', 'sneaker', 'bunny', 'zori'] },
    ],
  },
]
export const soloPart = (s: SoloSlot) => SOLO_PARTS.find(p => p.s === s)!

/** 每封信開頭的一句日記，沒有線索 */
export const SOLO_OPEN = [
  '今天我起得早，街上只有鴿子。', '這一站比我想的還要熱鬧。', '我在這裡坐了很久，什麼都沒做。', '我本來想走另一條路，後來還是走了這條。', '這裡的光很好看，我多待了一下。',
  '聽到有人在唱歌，我停下來聽完才走。', '我迷路了一下，不過繞的那段路也不錯。', '這裡有點像我住的地方，又不太像。', '門口的貓看了我一眼，就繼續睡了。', '一個人走，想停就停，這點很好。',
  '今天沒跟什麼人說話，可是不覺得悶。', '我把地圖收起來，跟著前面的人走了一小段。', '肚子有點餓，先走再說。', '我數了一下，這條街有七張長椅。', '風把一張傳單吹到我腳邊，我撿起來看完了。',
]

/** 小挑戰。say 是熱鬧一點才有，coin 是白天才有，point 和 far 要知道上一站在哪裡 */
export type SoloTaskId = 'color' | 'flip' | 'where' | 'hide' | 'puzzle' | 'shoot' | 'sketch' | 'eyes' | 'point' | 'far' | 'coin' | 'say' | /** 端一杯茶：不再抽到，只留給以前做過的 */ 'tea'
export const SOLO_TASKS: { id: SoloTaskId; n: string; d: string; how: string }[] = [
  { id: 'color', n: '顏色獵人', d: '找一樣指定顏色的東西，拍下來。像不像，手機會算。', how: '手機算顏色有幾成' },
  { id: 'flip', n: '哪一塊不對', d: '拍一張眼前的風景，手機會偷偷翻動其中一格。把它找出來。', how: '手機知道答案' },
  { id: 'where', n: '剛剛在哪裡', d: '拍一張照片，看十秒就蓋起來。猜一小塊原本在哪一格。', how: '手機知道答案' },
  { id: 'hide', n: '他躲在哪裡', d: '拍一張眼前的風景，他的影子會偷偷躲進去。把他找出來。', how: '手機知道答案' },
  { id: 'puzzle', n: '拼回去', d: '拍一張照片，手機切成九塊打散。用最少的次數換回來。', how: '手機算換了幾次' },
  { id: 'shoot', n: '補拍他的底片', d: '他有一張照片拍壞了，主角不見了。照他說的位置重拍一張，再親手洗出來。', how: '手機看主角有沒有站對位置' },
  { id: 'sketch', n: '三十秒速寫', d: '看著眼前的東西，用手指畫三十秒。畫會放進今晚的明信片。', how: '畫完就有' },
  { id: 'eyes', n: '閉眼三十秒', d: '找地方坐好，按住螢幕、閉上眼睛。覺得三十秒到了就放開。', how: '手機計時' },
  { id: 'point', n: '指回去', d: '站著不動，憑感覺把手機指向上一站的方向。', how: '指南針對答案' },
  { id: 'far', n: '走了多遠', d: '猜猜從上一站到這裡，直線有多遠。', how: '用兩站的位置算' },
  { id: 'coin', n: '丟硬幣走路', d: '丟三次硬幣，決定左轉還是右轉，看會走到哪裡。', how: '自己說了算' },
  { id: 'say', n: '說一句話', d: '跟店員或路人說一句話。', how: '自己說了算' },
]
export const soloTask = (id: SoloTaskId) => SOLO_TASKS.find(t => t.id === id)!
/** 顏色獵人：色相範圍 a 到 b */
export const SOLO_COLORS: { n: string; c: string; a: number; b: number; eg: string }[] = [
  { n: '郵筒紅', c: '#C8372D', a: -20, b: 16, eg: '招牌、車子、點心包裝都可以' },
  { n: '晴天藍', c: '#3F7FB0', a: 190, b: 245, eg: '天空、指標、制服都可以' },
  { n: '葉子綠', c: '#4C8A5B', a: 75, b: 165, eg: '樹、菜單、藥局的招牌都可以' },
  { n: '香蕉黃', c: '#E6B422', a: 40, b: 68, eg: '警示線、便當、花都可以' },
  { n: '橘子橘', c: '#E07B2C', a: 17, b: 39, eg: '燈籠、水果、夕陽都可以' },
]
export const SOLO_SOUNDS = ['電車', '腳步聲', '有人在笑', '風', '鳥叫', '煮東西的聲音', '音樂', '水聲', '什麼都沒有']
export const SOLO_SAYS = ['問店員最推薦哪一樣，再決定要不要點。', '用當地話跟店員說一次好吃，或謝謝。', '跟店員說一聲早安、你好或辛苦了。', '問一個人，附近他最喜歡哪裡。', '結帳時，稱讚店裡的一樣東西。', '請人幫你拍一張照，再問要不要幫他拍。']
/** 補拍他的底片：一格一種構圖。t 是遊戲裡的名字，say 是他的紙條，real 和 why 洗出來才說；id 對到輔助線（soloArt 的 guide）和算法（utils/soloFrame.ts）；mark、more 是拍完要依序點哪裡。舊紀錄用順序記，新的只能加在最後 */
export type SoloFrameId = 'thirds' | 'center' | 'mirror' | 'lead' | 'diag' | 'frame' | 'space' | 'layer' | 'tri' | 'spiral' | 'small' | 'low' | 'look' | 'odd'
export const SOLO_FRAMES: { id: SoloFrameId; t: string; say: string; how: string; /** 第一樣可以圈起來，知道多大 */ ring?: true; mark: string; /** 還要再點哪裡 */ more?: string[]; tip: string; /** 拍之前的小撇步 */ pro: string; real: string; why: string }[] = [
  { id: 'thirds', t: '四顆星', say: '畫面上有四顆星。把主角放在其中一顆上，不要放正中間。', how: '把主角放到其中一顆星上。有地平線的話，對齊橫的虛線。', ring: true, mark: '主角', tip: '再靠近星星一點就亮了。', pro: '讓光從你背後或旁邊照過來，主角才不會變成一團黑。', real: '三分法', why: '主角不放正中間，畫面會更有空間感。' },
  { id: 'center', t: '只有一盞燈', say: '畫面中間有一盞燈。讓主角站在燈下，旁邊越空越好。', how: '讓主角站到燈下，四周越乾淨越好。', ring: true, mark: '主角', tip: '再往燈的中間站一點。', pro: '往前走幾步，讓主角大一點，把雜亂的東西擠出畫面。', real: '中央構圖', why: '只有一個主角時，放正中間最有力。' },
  { id: 'mirror', t: '對摺的世界', say: '畫面中間有一條摺線。對準大門或走廊的中心，讓左右兩邊長得一樣。', how: '站到正中央，讓摺線對準建築或走道的中心。', mark: '左右對稱的中心', tip: '左右移一下，中心對準摺線就疊得起來了。', pro: '先站正再拍。地磚、門框的縫是最好的對準線。', real: '對稱', why: '左右一樣的畫面，看起來很安定。' },
  { id: 'lead', t: '會帶路的線', say: '找一條往遠處走的路或欄杆，讓它一路通到畫面上的星星。', how: '讓那條線從角落出發，走到其中一顆星，或正中間。', mark: '線的盡頭', more: ['線從哪裡進到畫面'], tip: '線要從畫面的邊邊進來，盡頭落在星星上。', pro: '手機放低一點，路會看起來更長。', real: '引導線', why: '路和欄杆會把眼睛帶到遠方。' },
  { id: 'diag', t: '溜滑梯', say: '畫面上有兩條斜的滑梯。找樓梯或斜坡，讓主角站在滑梯上。', how: '讓樓梯、斜坡或一排攤子沿著滑梯走，主角站在滑梯上。', mark: '滑梯的上面', more: ['滑梯的下面'], tip: '滑梯還不夠斜或太短，往旁邊走幾步再拍。', pro: '站到樓梯旁邊拍，比正對著拍更斜。', real: '對角線', why: '斜的線條比平的更有動感。' },
  { id: 'frame', t: '偷看', say: '躲在門窗或樹枝後面拍，讓它們圍住四邊，主角在洞裡。', how: '退後一步，讓門窗或樹枝圍住四邊，主角放在洞裡。', ring: true, mark: '洞裡的主角', tip: '主角再往洞的中間一點。', pro: '讓框暗一點、裡面亮一點，眼睛自然會往裡面看。', real: '框中框', why: '用門窗把主角框起來，像在看一幅畫。' },
  { id: 'space', t: '留位子給我', say: '畫面中間是我的位子，先幫我空著。你的主角放旁邊。', how: '找一片乾淨的天空、牆或水面，主角站旁邊，別坐到他的位子。', ring: true, mark: '主角', tip: '主角坐到他的位子了，再往旁邊一點。', pro: '背景越單純越好，天空、牆壁、海面最適合。', real: '留白', why: '空出一大片，主角小小的反而更顯眼。' },
  { id: 'layer', t: '躲貓貓', say: '蹲低一點，讓花或杯子擋住畫面下面，主角在它們後面。', how: '讓花、葉子或杯子擋住下面，主角在後面。', ring: true, mark: '後面的主角', tip: '主角再高一點，下面留給你躲。', pro: '前面的東西離鏡頭近一點，會糊糊的，更有層次。', real: '前景', why: '近的、遠的都有，照片就有深度。' },
  { id: 'tri', t: '三角隊形', say: '找三樣東西，讓它們排成一個三角形。不要排成一直線。', how: '三個杯子、三盞燈、三個人都可以，高低錯開。', mark: '第一樣東西', more: ['第二樣東西', '第三樣東西'], tip: '三樣快排成一直線了，讓其中一樣高一點或低一點。', pro: '一高兩低最好看，坐著從斜上方拍也可以。', real: '三角構圖', why: '眼睛會在三個點之間繞，畫面很穩又不無聊。' },
  { id: 'spiral', t: '蝸牛殼', say: '畫面上有一個蝸牛殼。讓主角躲在殼的最裡面。', how: '把主角放到殼中心的星星上，路或海岸跟著殼彎過去更好。', ring: true, mark: '主角', tip: '主角再往蝸牛殼的中心靠一點。', pro: '找彎彎的東西：海岸線、樓梯、河道。', real: '黃金螺旋', why: '眼睛會順著彎一路轉到主角身上。' },
  { id: 'small', t: '小人國', say: '找一個很大很大的東西，讓主角在旁邊變得很小。', how: '大樹、高樓、一座山都行。主角不要比畫面上的小框高。', mark: '主角的頭頂', more: ['主角的腳'], tip: '主角還太大，退遠一點再拍。', pro: '退遠一點，讓那個大東西整個進到畫面裡。', real: '大小對比', why: '旁邊有小小的主角，才看得出那個東西有多大。' },
  { id: 'low', t: '變成小貓', say: '蹲下來，用小貓的高度往上拍。地面只留下面一點點。', how: '手機放低，鏡頭往上抬，讓地面落在虛線以下。', mark: '地面和背景的交界', tip: '地面還太多，鏡頭再往上抬一點。', pro: '可以把手機倒過來拿，鏡頭就會貼近地面。', real: '低角度', why: '從低的地方往上看，普通的東西也會變得很雄偉。' },
  { id: 'look', t: '他在看哪裡', say: '拍一個正在看遠方的主角。他看的那一邊，要留空。', how: '人、貓、雕像、車頭都可以。主角放一邊，看過去的那邊空出來。', ring: true, mark: '主角', more: ['他看的方向'], tip: '他前面太擠了，把主角移到另一邊一點。', pro: '等他轉頭再拍，側臉比正面更有故事。', real: '視線留白', why: '前面留了空間，看的人會跟著好奇他在看什麼。' },
  { id: 'odd', t: '不一樣的那個', say: '找一整排一樣的東西，裡面有一個不一樣。拍它。', how: '一排燈籠、窗戶、扭蛋機都行。讓不一樣的那個落在星星上。', ring: true, mark: '不一樣的那個', tip: '讓不一樣的那個再靠近星星一點。', pro: '正對著拍，讓整排塞滿畫面，不要露出旁邊的東西。', real: '重複與例外', why: '一樣的東西越多，不一樣的那個就越搶眼。' },
]
