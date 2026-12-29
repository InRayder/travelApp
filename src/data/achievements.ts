/** 成就貼紙：53 張，其中 17 張是祕密行動的，沒玩過就不會出現。圖在 badgeArt.ts，代號一樣；怎麼算在 utils/collection.ts */
const COMPANION = '旅程結束後，在圖鑑的「成就」選這趟和誰去'

export const ACHIEVEMENT_GROUPS = [
    { name: '出發和移動', items: [
        { id: 'first', name: '第一次出發', cond: '第一趟旅程開始那天' },
        { id: 'fly', name: '飛上天', cond: '第一次搭飛機' },
        { id: 'rail', name: '鐵道迷', cond: '搭電車累計 20 段', goal: 20, unit: '段' },
        { id: 'ferry', name: '乘風破浪', cond: '搭過一次渡輪' },
        { id: 'walker', name: '走路健將', cond: '一天走路超過 2 小時', note: '照行程排的走路路段算' },
        { id: 'globe', name: '繞地球一圈', cond: '累計飛行 4 萬公里', goal: 40000, unit: '公里' },
    ] },
    { name: '每天的步調', items: [
        { id: 'early', name: '早起的鳥', cond: '早上 7 點前就到第一站', note: '要按「到了」記下時間' },
        { id: 'owl', name: '夜貓子', cond: '晚上 10 點後才到最後一站', note: '要按「到了」記下時間' },
        { id: 'ontime', name: '準時達人', cond: '一天的每一站都準時到，至少 3 站', note: '晚 10 分鐘以內都算準時，要按「到了」記下時間' },
        { id: 'slow', name: '慢慢晃也會到', cond: '晚到 1 小時以上，還是去了', note: '要按「到了」記下時間' },
        { id: 'packed', name: '滿滿一天', cond: '一天去了 8 站' },
        { id: 'lazy', name: '悠閒日', cond: '一整天只去 1、2 站', note: '出發和回家那天不算' },
    ] },
    { name: '吃喝和記錄', items: [
        { id: 'noodle', name: '麵食控', cond: '吃過 5 家麵店', goal: 5, unit: '家' },
        { id: 'sweet', name: '甜點胃', cond: '去過 5 間咖啡或甜點店', goal: 5, unit: '間' },
        { id: 'five', name: '一日五餐', cond: '一天吃了 5 站' },
        { id: 'diary', name: '日記全勤', cond: '一趟每天都寫日記' },
        { id: 'photos', name: '攝影師', cond: '一趟的日記放了 30 張照片', note: '旅伴放的也算' },
        { id: 'stamps', name: '印章職人', cond: '做了 10 顆旅遊印章', goal: 10, unit: '顆' },
    ] },
    { name: '和誰一起', items: [
        { id: 'solo', name: '獨行俠', cond: '一個人走完一趟', note: COMPANION },
        { id: 'couple', name: '完美伴侶', cond: '和另一半走完一趟', note: COMPANION },
        { id: 'family', name: '家族旅行', cond: '和家人走完一趟', note: COMPANION },
        { id: 'friends', name: '好友同行', cond: '和朋友走完一趟', note: COMPANION },
        { id: 'together', name: '一起出發', cond: '行程裡有旅伴，一起走完一趟' },
        { id: 'crew', name: '老班底', cond: '和旅伴走完 5 趟', goal: 5, unit: '趟' },
    ] },
    { name: '季節和節日', items: [
        { id: 'sakura', name: '櫻花季', cond: '行程裡有賞櫻，而且去了' },
        { id: 'maple', name: '賞楓', cond: '行程裡有賞楓，而且去了' },
        { id: 'snow', name: '賞雪', cond: '行程裡有賞雪或滑雪，而且去了' },
        { id: 'firework', name: '煙火大會', cond: '行程裡有煙火，而且去了' },
        { id: 'festival', name: '祭典', cond: '行程裡有祭典或燈會，而且去了' },
        { id: 'xmas', name: '旅途聖誕', cond: '在旅途中過 12/24 或 12/25' },
    ] },
    { name: '特別的旅程', items: [
        { id: 'book', name: '手札完成', cond: '一本手札每一頁都貼了東西' },
        { id: 'budget', name: '荷包守門員', cond: '整趟沒有超出預算', note: '要先設預算，也要有記帳' },
        { id: 'newyear', name: '旅途跨年', cond: '在旅途中跨年' },
        { id: 'seasons', name: '四季旅人', cond: '春夏秋冬都出門過', goal: 4, unit: '季' },
        { id: 'drive', name: '公路旅行', cond: '行程裡有開車', note: '交通選「開車」，或站名有「自駕」「租車」' },
        { id: 'long', name: '長途旅行', cond: '一趟玩了 10 天以上' },
    ] },
    { name: '祕密行動', secret: true, items: [
        { id: 'mission', name: '第一次出任務', cond: '玩完第一天的祕密行動' },
        { id: 'gamer', name: '小遊戲王', cond: '贏過 10 場小遊戲', goal: 10, unit: '場' },
        { id: 'daystar', name: '當日之星', cond: '一天拿到最多星星，累計 5 次', goal: 5, unit: '次' },
        { id: 'streak', name: '天天有祕密', cond: '同一趟玩 5 天' },
        { id: 'actor', name: '金獎演技', cond: '當臥底，整天沒被抓到' },
        { id: 'eye', name: '火眼金睛', cond: '猜中臥底 5 次', goal: 5, unit: '次' },
        { id: 'agent', name: '使命必達', cond: '完成 20 個祕密任務', goal: 20, unit: '個' },
        { id: 'unseen', name: '沒人發現', cond: '一整天的任務都沒被猜中', note: '玩「人人有任務」時' },
    ] },
    { name: '偵探任務和劇本殺', secret: true, items: [
        { id: 'refute', name: '論破', cond: '第一次說中偵探任務的真相' },
        { id: 'sleuth', name: '名偵探', cond: '四個偵探故事都解開', goal: 4, unit: '個' },
        { id: 'noon', name: '中午就知道', cond: '劇本殺第二天，中午就押中' },
        { id: 'sealed', name: '守口如瓶', cond: '不想說的事，玩完都沒被問出來', note: '玩劇本殺時' },
        { id: 'cinema', name: '片單全收', cond: '六張電影海報都收齊', goal: 6, unit: '張' },
    ] },
    { name: '昨天的旅人', secret: true, items: [
        { id: 'yesterday', name: '昨天的旅人', cond: '走完一趟，跟他見到面' },
        { id: 'noskip', name: '一封不漏', cond: '走完一趟，每一站的小挑戰都沒跳過' },
        { id: 'seethru', name: '看穿你了', cond: '走完一趟，每一晚都猜對' },
        { id: 'mailed', name: '信收到了', cond: '拆開上一趟寫給自己的信' },
    ] },
] as const

export type AchievementId = (typeof ACHIEVEMENT_GROUPS)[number]['items'][number]['id']
export interface Achievement { id: AchievementId; name: string; cond: string; note?: string; goal?: number; unit?: string }
export const ACHIEVEMENTS: Achievement[] = ACHIEVEMENT_GROUPS.flatMap(g => [...g.items] as Achievement[])
/** 祕密行動的成就：沒玩過的人，畫面上不出現 */
export const SECRET_ACHIEVEMENTS = new Set<string>(ACHIEVEMENT_GROUPS.flatMap(g => 'secret' in g ? g.items.map(i => i.id) : []))
export const achievementOf = (id: string) => ACHIEVEMENTS.find(a => a.id === id)
