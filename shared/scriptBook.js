/**
 * 請 Claude 寫的劇本殺：給 Claude 的規則、能不能玩的檢查、難度。App 和伺服器（連接器）共用。
 * 兩種：truth 找真相（2 到 6 人，不一定有壞人），crime 抓兇手（剛好 4 人，路上撿東西問人）。
 * 寫好的內容只當文字用，沒過檢查就不能玩。純 JS，型別寫在 scriptBook.d.ts。
 */
import { levelFrom } from './scriptLevel.js'

export const SCRIPT_BOOK_ID = /^s_[a-z0-9]{6,20}$/
/** json：整本最多幾個字（firestore.rules 的 own 也有一樣的上限）；books：最多存幾本 */
export const SCRIPT_LIMITS = { json: 40000, books: 20 }
export const SCENE_NAMES = ['城市白天', '城市夜晚', '溫泉旅館', '展廳', '機場', '戲院', '山上', '海邊', '廚房', '雪地鐵路', '老店']
export const MOOD_NAMES = ['溫馨', '搞笑', '懸疑']
/** 角色的造型、章節的圖，畫在 src/components/secret/scriptArt.ts */
export const LOOK_NAMES = ['眼鏡和格子衣', '貝雷帽和眼鏡', '登山客', '眼鏡和領巾', '耳機和帽T', '水手', '送貨員', '畫家', '麵包師', '祭典頭巾', '領結紳士', '記者', '廚師', '花襯衫', '音樂家', '吊帶褲廚師', '旅客', '列車長', '圍巾長輩', '背包客']
export const PIC_NAMES = ['一封信', '木箱', '夜裡的火車', '雨中的人影', '燈塔', '書架', '貓', '包裹', '鑰匙', '鐘', '杯子', '舊電話', '藥箱', '一鍋湯']
export const LEVEL_NAMES = ['簡單', '普通', '困難']
export const KIND_NAMES = { truth: '找真相', crime: '抓兇手' }

/** 每種難度：分數從多少、到多少（不含），寫的時候要做到什麼，不對時怎麼改 */
const WANT = {
    truth: {
        簡單: [0, 40, '三題合起來，最少只要湊 3 句本子就答得出來。每一題都準備兩條不同的路，由不同的人各拿一條，少一條也解得開。', '多給一條不同的路，讓別的角色也有一句可以推出同一個答案'],
        普通: [35, 60, '三題合起來，最少要湊 4 句本子。只有一題有兩條不同的路，另外兩題只有一條。', '調整線索，讓最少要湊的句子是 4 句，只有一題有兩條路'],
        困難: [55, 101, '三題合起來，最少要湊 5 到 6 句本子。每一題只有一條路，而且每一題都要把兩個人的話放在一起才答得出來。重要的句子只佔全部的兩成左右。', '拿掉多餘的路，讓每一題都要把兩個人的話放在一起，最少湊 5 句'],
    },
    crime: {
        簡單: [0, 50, '三題合起來，最少只要問對 1 到 2 件東西。兇手那一題準備兩條不同的路，少問一件也猜得到。', '多給一條不同的路，讓另一件東西也能排除同樣的人'],
        普通: [45, 70, '三題合起來，最少要問對 3 件東西，一件排除一個人。', '調整線索，讓最少要問對的東西是 3 件'],
        困難: [65, 101, '三題合起來，最少要問對 4 件以上的東西。每一題只有一條路，而且兇手那一題要把兩件東西放在一起，才排除得掉其中一個人。', '拿掉多餘的路，讓最少要問對的東西是 4 件以上'],
    },
}
export const levelRange = (kind, lv) => WANT[kind][lv].slice(0, 2)
export const playersOf = (kind, n) => kind === 'crime' ? 4 : Math.min(6, Math.max(2, n || 3))

/** 給 Claude 的規則全文。link：連接器用，寫好直接送出，不用貼在對話裡 */
export function scriptRules({ kind, n: want, mood, lv, link = false }) {
    const crime = kind === 'crime', n = playersOf(kind, want)
    return `請幫「祕密行動」寫一本全新的劇本殺，給 ${n} 個人玩，類型是「${KIND_NAMES[kind]}」，氣氛要「${mood}」，難度要「${lv}」。

【這是什麼】
一群朋友旅行時邊走邊玩。每個人演一個角色，各有一本自己的本子，共四章。一開始有第一章，每到一站多一章，也多一份大家都看得到的公用文件。晚上一起回答三題。畫面不會提示哪一句重要。${crime ? `
這一本有一個兇手、一個共犯，另外兩個人沒有動手。四個人都有不想說的事。
路上會撿到 8 件東西。撿到的人只能拿去問一個人。問對了，對方有兩句真話，自己選一句說。另一句要在小遊戲贏了才逼得出來。
兇手和共犯開會時可以說謊，其他人要靠撿到的東西和公用文件，找出是誰。` : `
大家一起找出到底發生了什麼事。`}

【故事】
1. 原創，不要用現成作品的人物、名字或情節。不要用真的店名和真人。
2. ${crime ? '可以有人受傷或過世，但是不要寫血腥的畫面。兇手有說得通的理由，不是天生的壞人。' : '不一定要有壞人，重點是找到真相。不要死亡。'}不要性、歧視、賭博、自殺。
3. 全部用台灣繁體中文。
4. 故事的地點不要寫死，需要城市名稱時寫 {城}，App 會換成他們當天的城市。
5. 白天不管走到哪一站都說得通。不要寫「你們現在站在某某店裡」。
6. 角色只寫職業或身分（例如「郵差」），不取名字，不寫性別。本子裡用「你」稱呼玩家。

【好讀，跟劇情一樣重要】
玩家在路上用手機看，要念一遍就懂。
- 一句只講一件事。一句最多 40 個字，兩個標點中間最多 20 個字。一格（本子的一句）最多 70 個字。
- 用平常聊天的字。不要文言、成語，也不要像翻譯的句子，例如「進行」「予以」「對於……來說」「然而」。不要用分號。
- 誰做了什麼要寫清楚。看到「他」「對方」「那個」，讀前一句就要知道是誰、是什麼。
- 照發生的先後寫。同一樣東西、同一個人，從頭到尾用同一個叫法。
- 重要的句子也要像平常說話，不能像謎語，也不能像在提示。
- 不要每一句都用「你」開頭。
- 不好讀：「你想起下午有一個包裹要寄給畫家，就跑去敲門。」（敲誰的門？）好讀：「你想起下午有一個包裹要寄給畫家，就跑去敲畫家的門。」
- 不好讀：「嚐不到但是你認得煮湯的樣子。」好讀：「你嚐不到味道。可是看一眼顏色，你就知道是誰煮的。」
- 全部寫完以後，從第一句慢慢念到最後一句。念起來卡住的，就重寫。

【本子】
7. 剛好 ${n} 個角色，每個角色四章。第一章 4 到 8 句，後三章各 2 到 5 句，整本最多 700 個字。
8. when 是四章大概什麼時候的事，例如「昨天傍晚」。每個角色的同一章都要在那段時間裡。不能寫出會說破答案的時間。
9. 第一章寫你是誰、你的習慣，還有剛好一句不太想說的事，句子最前面加「!」。${crime ? `
10. 兇手做的事寫在第三章，共犯幫了什麼也寫在第三章。兇手的第一章要提醒「不管誰問，都先別說」。共犯要有說得通的理由，兇手不知道是誰幫的。
11. 另外兩個人的「!」是跟案子無關的祕密，但是會讓人懷疑他們。` : `
10. 那件不想說的事，不能是謎題的關鍵。
11. 沒有人是壞人也可以。誤會、好意、巧合都是好的真相。`}
12. 重要的句子最前面加「*」，每個角色 2 到 6 句。又重要又不想說的寫「*!」。其他是閒話，要讀起來一樣自然，讓人分不出來。
13. 本子裡的話一定是真的。角色可以誤會，但要寫成「你以為」。
14. 時間、數量、顏色、方向，前後一定要一致。寫完請自己從頭對一次。

【公用文件】
15. 剛好 5 份，at 從 0 到 4 各一份。每份 2 到 9 句。用來對照${crime ? '大家說的話' : '本子'}，不能直接寫出答案。
${crime ? `
【路上撿到的東西】
16. 剛好 8 件，at 是 1、2、3、4 各兩件。by 是誰撿到，on 是跟誰有關，兩個不能是同一個人。同一個 at 的兩件，要由不同的人撿到。
17. 每個人剛好撿到兩件，也剛好有兩件跟自己有關。
18. text 是大家晚上都看得到的說明，不能寫出是誰的。
19. say 是兩句真話，都用「我」說，不管選哪一句都不能說謊。說出來就藏不住祕密的那一句，前面加「!」，兩句最多一句有「!」。兩個沒有動手的人，都至少要有一句「!」。兇手和共犯的真話要像不小心說溜嘴，不能直接承認。
20. 用在推理裡的東西，兩句真話不管說哪一句，都要能排除一樣的選項。

【三個問題】
21. 第一題問事情是什麼時候發生的，4 個選項。第二題問兇手是誰。第三題問幫忙的那個人，例如「把鐘撥快的是誰？」。後面兩題的選項都是四個角色的名稱，照 roles 的順序。answer 從 0 算起。
22. 每一個錯的選項，都要排除得掉。寫在 proof：who 寫文件或東西的名稱，不能寫角色，因為本子裡的話可能是假的。says 照抄文件的句子、東西的 text 或 say 裡的一小段。out 是可以排除哪幾個選項。要把好幾句放在一起才排除得掉，其他句子寫在 with。只要有第二條路也推得出來，也要寫進去，不能漏掉。
23. 不能只靠一句話，就把三個錯的選項全部排除。
24. 兇手那一題，只靠兩個沒有動手的人撿到的東西和公用文件，就要答得出來。不然兇手把東西收著不問，大家就輸定了。` : `
【小遊戲的線索】
16. prizes 剛好 4 個，是小遊戲贏家拿到的線索。至少一個是空的 ""，也可以放一句沒什麼用的，讓人猜不透贏家拿到什麼。

【三個問題】
17. 每題 4 個選項，只有 1 個對，answer 從 0 算起。
18. 每一個錯的選項，都要有句子可以排除。寫在 proof：says 要照抄本子或文件裡的一小段原文，out 是可以排除哪幾個選項。如果要把好幾句放在一起才排除得掉，其他句子寫在 with。只要有第二條路也推得出來，也要寫進去，不能漏掉。
19. 不能只靠一句話，就把三個錯的選項全部排除。每題至少要用到兩個來源。
20. 任何一個人只靠自己的本子和公用文件，都不能答完三題。每個角色都要至少有一句用在 proof 裡。
21. proof 裡用到的本子句子，都要有「*」。`}

【難度：${lv}】
${WANT[kind][lv][2]}
難度由程式算：讓很多隊伍隨便玩，看有多少隊解得開，再看最少要湊幾${crime ? '件' : '句'}、重點佔多少。算出來不對會退回來改。
${crime ? '' : n > 2 ? `
【檢查點】
22. 人不夠時會分兩天玩，第一天晚上先答檢查點。寫 3 到 5 題，needs 是要有第幾個角色才答得出來，從 0 算起。至少 3 題的 needs 是 0 或 1。
23. 檢查點的答案，不能跟三個問題的正確答案一樣，也不能直接透露真相。
` : `
【檢查點】
22. 兩個人的劇本不用檢查點，checkpoints 給空的 []。
`}
【圖，可以不放】
look 是角色的造型，從這裡挑，不要重複：${LOOK_NAMES.join('、')}。
pics 是四章各一張圖，從這裡挑，沒有適合的就留空字串：${PIC_NAMES.join('、')}。圖裡的東西，那一章的文字一定要先提到。不要挑會洩漏答案的圖。

【格式】
${link ? '整本是一個 JSON 物件，用 save_script 送出。不要貼在對話裡，也不要說出劇情，因為請你寫的人也要玩。' : '只回一段 JSON，放在程式碼區塊裡。前後不要解釋，也不要說出劇情，因為請你寫的人也要玩。'}
{
 "kind": "${kind}", "title": "8 個字以內", "tagline": "兩句介紹，不能透露真相", "fit": "適合的地點，例如老街、市區",
 "scene": "從這裡選一個：${SCENE_NAMES.join('、')}", "mood": "${mood}",
 "when": ["第一章的時間", "第二章", "第三章", "第四章"],
 "film": ["開場短片第一幕的字", "第二幕", "第三幕"],
 "brief": {"who": "你們是……", "tx": ["前情一", "前情二"], "go": "今天的目標"},
 "beats": ["第一站的一句旁白", "第二站", "第三站", "第四站", "第五站"],
 "roles": [{"name": "角色",${crime ? ' "see": "大家都知道的一句介紹",' : ''} "look": "造型", "pics": ["", "", "圖的名稱", ""], "secret": "不想說的事，短句", "chapters": [["!…", "*…", "…"], ["…"], ["…"], ["…"]]}],
 "docs": [{"name": "文件名稱", "at": 0, "lines": ["…", "…"]}],
${crime ? ` "killer": "兇手的角色名稱", "helper": "共犯的角色名稱",
 "clues": [{"at": 1, "by": "撿到的角色", "on": "跟哪個角色有關", "name": "東西的名稱", "text": "看得到的樣子", "say": ["真話一", "!真話二"]}],` : ' "prizes": ["小遊戲贏家拿到的線索", "…", "", "…"],'}
 "questions": [{"q": "問題？", "options": ["", "", "", ""], "answer": 0, "how": "揭曉時的說明", "who": "${crime ? '哪些東西和文件要放在一起看' : '誰的話要放在一起'}", "proof": [{"who": "${crime ? '文件或東西的名稱' : '角色或文件的名稱'}", "says": "原文的一小段", "out": [1, 2], "with": [{"who": "另一個來源", "says": "要一起看的那一句"}]}]}],
${crime ? '' : ` "checkpoints": [{"needs": 0, "q": "問題？", "options": ["", "", "", ""], "answer": 0, "how": "說明"}],
`} "truth": ["真相一", "真相二", "真相三"],
 "win": {"title": "${crime ? '抓到兇手' : '全對'}的結局名稱", "text": "兩句"}, "lose": {"title": "${crime ? '兇手逃掉' : '沒答對'}的結局名稱", "text": "兩句，留一點伏筆"}
}`
}

/** 貼上的整段裡找出 JSON；讀不到是 null */
export function parseBook(raw) {
    if (raw && typeof raw === 'object') return raw
    const t = String(raw || ''), i = t.indexOf('{'), j = t.lastIndexOf('}')
    if (i < 0 || j < i) return null
    try { return JSON.parse(t.slice(i, j + 1)) } catch { return null }
}

// ---- 檢查 ----
const txt = (v, max = 160) => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const arr = (v, a, b = a) => Array.isArray(v) && v.length >= a && v.length <= b
const bare = (t) => t.replace(/^[*!]+/, '')
const four = (q) => arr(q?.options, 4) && q.options.every(o => txt(o, 60)) && new Set(q.options).size === 4 && [0, 1, 2, 3].includes(q.answer) && txt(q?.q, 80) && txt(q?.how, 300)
const says = (p) => txt(p?.who, 40) && txt(p?.says)
/** 「!*」和「*!」一樣，存的時候統一 */
const mark = (t) => t.trim().replace(/^!\*/, '*!')
const hasKey = (l) => /^!?\*/.test(l), isShy = (l) => /^\*?!/.test(l)

/** 格式對不對。錯了畫面會壞，所以打開別人發的本子也會檢查 */
function shapeProblems(b) {
    const e = [], bad = (m) => { e.push(m) }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return ['讀不到內容，請把整段程式碼貼上來。']
    if (JSON.stringify(b).length > SCRIPT_LIMITS.json) return ['整本太長了，請精簡。']
    const crime = b.kind === 'crime'
    if (!Object.hasOwn(KIND_NAMES, String(b.kind))) bad('kind 要寫 truth 或 crime。')
    for (const [k, t, m] of [['title', '標題', 12], ['tagline', '介紹', 80], ['fit', '適合的地點', 20]]) if (!txt(b[k], m)) bad(`少了${t}，或是超過 ${m} 個字。`)
    if (!SCENE_NAMES.includes(b.scene)) bad('場景要從清單裡選。')
    if (!MOOD_NAMES.includes(b.mood)) bad('氣氛要從清單裡選。')
    if (!arr(b.when, 4) || !b.when.every(x => txt(x, 30))) bad('when 要剛好四個，寫每一章大概是什麼時候。')
    if (!arr(b.film, 3) || !b.film.every(x => txt(x))) bad('開場短片要剛好三句。')
    if (!txt(b.brief?.who) || !arr(b.brief?.tx, 2) || !b.brief.tx.every(x => txt(x)) || !txt(b.brief?.go)) bad('任務簡報不完整。')
    if (!arr(b.beats, 5) || !b.beats.every(x => txt(x))) bad('每一站的旁白要剛好五句。')
    if (!arr(b.truth, 1, 4) || !b.truth.every(x => txt(x, 300))) bad('真相要一到四句。')
    if (!['win', 'lose'].every(k => txt(b[k]?.title, 20) && txt(b[k]?.text, 200))) bad('兩種結局都要寫。')
    if (!crime && (!arr(b.prizes, 4) || !b.prizes.every(x => x === '' || txt(x)))) bad('小遊戲的線索要剛好四個，可以有空的。')
    if (!arr(b.roles, 2, 6) || !b.roles.every(r => txt(r?.name, 12) && txt(r?.secret, 60) && arr(r?.chapters, 4) && r.chapters.every(c => arr(c, 1, 8) && c.every(x => txt(x)) && c.every(x => bare(mark(x)))))) return [...e, '角色要 2 到 6 個，每個都要有名稱、不想說的事和四章。']
    if (!arr(b.docs, 5) || !b.docs.every(d => txt(d?.name, 20) && arr(d?.lines, 2, 9) && d.lines.every(x => txt(x))) || [0, 1, 2, 3, 4].some(i => b.docs.filter(d => d.at === i).length !== 1)) return [...e, '公用文件要剛好五份，每一站一份，每份 2 到 9 句。']
    if (!arr(b.questions, 3) || !b.questions.every(q => four(q) && txt(q?.who, 80) && arr(q?.proof, 1, 12) && q.proof.every(p => says(p) && Array.isArray(p.out) && p.out.every(x => [0, 1, 2, 3].includes(x)) && (p.with === undefined || arr(p.with, 0, 6) && p.with.every(says))))) return [...e, '要剛好三題，每題四個不同的選項、一個答案、說明和推理。']
    if (b.roles.some(r => r.look !== undefined && !LOOK_NAMES.includes(r.look))) bad('有角色的造型不在清單裡。')
    if (b.roles.some(r => r.pics !== undefined && !(arr(r.pics, 4) && r.pics.every(x => x === '' || PIC_NAMES.includes(x))))) bad('有圖的名稱不在清單裡，或不是剛好四個。')
    const roles = b.roles.map(r => r.name), names = [...roles, ...b.docs.map(d => d.name), ...(crime && Array.isArray(b.clues) ? b.clues.map(c => c?.name) : [])]
    if (new Set(names).size !== names.length) bad('角色、文件或東西的名稱重複了。')
    if (/{(?!城})/.test(JSON.stringify(texts(b)))) bad('大括號只能用 {城}。')
    if (crime) {
        if (roles.length !== 4) bad('抓兇手的劇本要剛好四個角色。')
        if (!b.roles.every(r => txt(r.see, 60))) bad('每個角色都要有 see，一句大家都知道的介紹。')
        if (!roles.includes(b.killer) || !roles.includes(b.helper) || b.killer === b.helper) return [...e, 'killer 和 helper 要寫兩個不同角色的名稱。']
        if (!arr(b.clues, 8) || !b.clues.every(c => [1, 2, 3, 4].includes(c?.at) && roles.includes(c.by) && roles.includes(c.on) && c.by !== c.on && txt(c.name, 20) && txt(c.text) && arr(c.say, 2) && c.say.every(x => txt(x) && bare(x)))) return [...e, 'clues 要剛好 8 件，每件都要有 at、by、on、name、text 和兩句 say，撿到的人和有關的人不能一樣。']
        if ([1, 2, 3, 4].some(i => { const l = b.clues.filter(c => c.at === i); return l.length !== 2 || l[0].by === l[1].by })) bad('at 是 1 到 4 各兩件，而且由不同的人撿到。')
        if (roles.some(r => b.clues.filter(c => c.by === r).length !== 2 || b.clues.filter(c => c.on === r).length !== 2)) bad('每個人都要剛好撿到兩件，也剛好有兩件跟自己有關。')
        if ([1, 2].some(i => b.questions[i].options.some((o, k) => o !== roles[k]))) return [...e, '第二題和第三題的選項要是四個角色的名稱，照 roles 的順序。']
        if (roles[b.questions[1].answer] !== b.killer || roles[b.questions[2].answer] !== b.helper) bad('第二題的答案要是兇手，第三題的答案要是共犯。')
    } else {
        const C = b.checkpoints ?? []
        if (!arr(C, 0, 8) || !C.every(c => four(c) && Number.isInteger(c.needs) && c.needs >= 0 && c.needs < b.roles.length)) bad('檢查點的格式不對。')
        else if (b.roles.length > 2 && C.filter(c => c.needs < 2).length < 3) bad('檢查點至少要三題，是前兩個角色就答得出來的。')
    }
    return e
}

/** 玩的人會看到的每一句（proof 只有程式看） */
const HIDDEN = ['proof', 'fit', 'look', 'pics', 'scene', 'mood', 'kind', 'killer', 'helper', 'by', 'on']
function texts(v, l = []) {
    if (typeof v === 'string') l.push(bare(v))
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!HIDDEN.includes(k)) texts(x, l)
    return l
}
const STIFF = /進行|予以|此人|該名|然而|之所以|對於[^，。]{1,12}(來說|而言)|；/
/** 好不好讀，程式查得到的部分：句子長度、標點間隔、像翻譯或文言的詞 */
const hardToRead = (b) => texts(b).filter(t => STIFF.test(t) || t.split(/[。！？]/).some(x => x.length > 45) || t.split(/[。！？，、：「」《》…（） ]/).some(x => x.length > 21 || (x.match(/的/g) || []).length > 3))

/** proof 的一句在哪裡。r 是角色（公用的是 -1）、l 原文、k 難度表用的代號，公用的是空字串 */
function sourceOf(b, p) {
    const r = b.roles.findIndex(x => x.name === p.who), d = b.docs.find(x => x.name === p.who), e = (b.clues || []).findIndex(x => x.name === p.who)
    if (r >= 0) {
        for (const [c, ls] of b.roles[r].chapters.entries()) { const n = ls.findIndex(t => t.includes(p.says)); if (n >= 0) return { r, l: ls[n], k: `${r}${c}${n}` } }
        return null
    }
    if (d) { const l = d.lines.find(t => t.includes(p.says)); return l ? { r: -1, l, k: '' } : null }
    if (e < 0) return null
    const c = b.clues[e]
    if (c.text.includes(p.says)) return { r: -1, l: c.text, k: '' }
    const l = c.say.find(t => t.includes(p.says))
    return l ? { r: -1, l, k: `E${e + 1}` } : null
}
/** 寫的推理，轉成算難度用的表 */
const whyFrom = (b) => b.questions.flatMap((q, i) => q.proof.map(p => [i, p.out, [...new Set([p, ...(p.with || [])].map(x => sourceOf(b, x)?.k).filter(Boolean))].join(' ')]))

/** 線索、推理、好不好讀、難度 */
function playProblems(b, want) {
    const e = [], bad = (m) => { e.push(m) }, crime = b.kind === 'crime'
    if (want.kind && b.kind !== want.kind) bad(`要「${KIND_NAMES[want.kind]}」的劇本，kind 寫 ${want.kind}。`)
    if (want.n && b.roles.length !== want.n) bad(`要 ${want.n} 個角色，現在是 ${b.roles.length} 個。`)
    b.roles.forEach(r => {
        const all = r.chapters.flat(), key = all.filter(hasKey).length, shy = r.chapters[0].filter(isShy).length
        r.chapters.forEach((c, i) => { if (i ? c.length < 2 || c.length > 5 : c.length < 4) bad(`「${r.name}」第${'一二三四'[i]}章的句數不對。`) })
        if (all.some(l => bare(l).length > 70)) bad(`「${r.name}」有句子太長。`)
        if (all.join('').length > 750) bad(`「${r.name}」的本子太長。`)
        if (shy !== 1 || (!crime && r.chapters.slice(1).flat().some(isShy))) bad(`「${r.name}」第一章要剛好一句不想說的事。`)
        if (key < 2 || key > 6) bad(`「${r.name}」的重要句子要 2 到 6 句，現在 ${key} 句。`)
    })
    const used = new Set(), solo = b.roles.map(() => 0), part = [b.killer, b.helper]
    b.questions.forEach((q, i) => {
        const no = `第${'一二三'[i]}題`, wrong = [0, 1, 2, 3].filter(x => x !== q.answer)
        const P = q.proof.map(p => ({ out: p.out, all: [p, ...(p.with || [])].map(x => ({ ...x, s: sourceOf(b, x) })) })), all = P.flatMap(p => p.all)
        const lost = all.find(x => !x.s)
        if (lost) { bad(`${no}的推理，在「${lost.who}」找不到「${lost.says.slice(0, 24)}」這一句。`); return }
        if (P.some(p => p.out.includes(q.answer))) bad(`${no}的推理把正確答案也排除了。`)
        if (wrong.some(x => !P.some(p => p.out.includes(x)))) bad(`${no}有錯的選項沒辦法排除，答案不只一個。`)
        if (P.some(p => p.all.length < 2 && wrong.every(x => p.out.includes(x)))) bad(`${no}只靠一句話就能答出來，太簡單。`)
        if (crime) {
            if (all.some(x => x.s.r >= 0)) bad(`${no}的推理只能用公用文件和撿到的東西，不能用角色的本子。`)
            // 兇手和共犯可以把撿到的東西收著不問
            if (i === 1 && wrong.some(x => !P.some(p => p.out.includes(x) && p.all.every(y => !y.s.k || !part.includes(b.clues[+y.s.k[1] - 1].by))))) bad('兇手那一題，要只靠沒有動手的人撿到的東西就答得出來。')
            return
        }
        if (new Set(all.map(x => x.who)).size < 2) bad(`${no}只用到一個人的資料。`)
        all.forEach(x => { if (x.s.r >= 0) { used.add(x.s.r); if (!hasKey(x.s.l)) bad(`${no}用到的「${bare(x.s.l).slice(0, 16)}」沒有標成重要。`) } })
        b.roles.forEach((_, r) => { if (wrong.every(x => P.some(p => p.out.includes(x) && p.all.every(y => y.s.r < 0 || y.s.r === r)))) solo[r]++ })
    })
    if (crime) {
        if (b.clues.some(c => c.say.filter(x => x[0] === '!').length > 1)) bad('每件東西的兩句真話，最多一句有「!」。')
        b.roles.forEach(r => { if (!part.includes(r.name) && !b.clues.some(c => c.on === r.name && c.say.some(x => x[0] === '!'))) bad(`「${r.name}」沒有動手，跟自己有關的東西至少要有一句「!」。`) })
    } else {
        solo.forEach((k, r) => { if (k === 3) bad(`「${b.roles[r].name}」一個人就能答完三題。`) })
        b.roles.forEach((r, i) => { if (!used.has(i)) bad(`「${r.name}」的本子跟答案無關，這個人會沒事做。`) })
        const fin = b.questions.map(q => q.options[q.answer])
        if ((b.checkpoints || []).some(c => fin.includes(c.options[c.answer]))) bad('檢查點的答案跟真相一樣，會洩底。')
    }
    hardToRead(b).slice(0, 5).forEach(t => bad(`這句不好讀，請拆短或換成平常說話的字：「${t.length > 32 ? `${t.slice(0, 32)}…` : t}」`))
    if (!e.length && want.lv) {
        const W = WANT[b.kind], v = levelFrom(bookScript(b, false), whyFrom(b)), [lo, hi] = W[want.lv]
        if (!v) bad('難度算不出來，請把推理寫完整。')
        else if (v.pt < lo || v.pt >= hi) bad(`難度算出來是 ${v.pt} 分，「${want.lv}」要 ${lo} 到 ${hi - 1} 分。請${W[want.lv === '普通' ? v.pt < lo ? '困難' : '簡單' : want.lv][3]}。`)
    }
    return e
}
/** 能不能玩。空的就是可以；want 是請 Claude 寫的時候選的，沒給就不比 */
export function bookProblems(b, want = {}) {
    const e = shapeProblems(b)
    return (e.length ? e : playProblems(b, want)).slice(0, 12)
}
export const canPlay = (b) => !shapeProblems(b).length

// ---- 換成 App 用的樣子 ----
const pick = (o, keys) => Object.fromEntries(keys.flatMap(k => o[k] === undefined ? [] : [[k, o[k]]]))
/** 要存的只留認得的欄位。先過檢查才能用 */
export function cleanBook(b) {
    const crime = b.kind === 'crime', P = (p) => ({ ...pick(p, ['who', 'says']), ...(p.out ? { out: p.out } : {}), ...(p.with?.length ? { with: p.with.map(x => pick(x, ['who', 'says'])) } : {}) })
    const end = (x) => pick(x, ['title', 'text'])
    return {
        ...pick(b, ['kind', 'title', 'tagline', 'fit', 'scene', 'mood', 'when', 'film']), brief: pick(b.brief, ['who', 'tx', 'go']), beats: b.beats,
        roles: b.roles.map(r => ({ ...pick(r, ['name', ...(crime ? ['see'] : []), 'look', 'pics', 'secret']), chapters: r.chapters.map(c => c.map(mark)) })),
        docs: [...b.docs].sort((x, y) => x.at - y.at).map(d => pick(d, ['name', 'at', 'lines'])),
        ...(crime ? { killer: b.killer, helper: b.helper, clues: [...b.clues].sort((x, y) => x.at - y.at).map(c => pick(c, ['at', 'by', 'on', 'name', 'text', 'say'])) }
            : { prizes: b.prizes, checkpoints: (b.checkpoints || []).map(c => pick(c, ['needs', 'q', 'options', 'answer', 'how'])) }),
        questions: b.questions.map(q => ({ ...pick(q, ['q', 'options', 'answer', 'how', 'who']), proof: q.proof.map(P) })),
        truth: b.truth, win: end(b.win), lose: end(b.lose),
    }
}
/** 換成內建劇本的格式（src/data/secretScripts.ts 的 Script） */
export function bookScript(b, level = true) {
    const crime = b.kind === 'crime', at = (n) => b.roles.findIndex(r => r.name === n), end = (t) => t.replace(/[。！]$/, '')
    // 沒挑造型的，從沒人用的補
    const taken = new Set(b.roles.map(r => r.look)), spare = LOOK_NAMES.filter(x => !taken.has(x))
    const s = {
        id: 'w', t: b.title, fit: b.fit, fk: [], d: b.tagline, when: b.when,
        roles: b.roles.map(r => ({ n: r.name, sec: end(r.secret), ...(crime ? { see: r.see } : {}), ch: r.chapters })),
        docs: b.docs.map(d => ({ n: d.name, at: d.at, h: d.lines })), win: crime ? [] : b.prizes,
        q: b.questions.map(q => [q.q, q.options, q.answer, 2]), truth: b.truth, steps: b.questions.map(q => [q.how, q.who]),
        ...(crime ? { crime: { killer: at(b.killer), helper: at(b.helper), ev: b.clues.map(c => ({ at: c.at, by: at(c.by), on: at(c.on), n: c.name, h: c.text, say: c.say })) } }
            : { ck: (b.checkpoints || []).map(c => [c.needs, c.q, c.options, c.answer, c.how]) }),
        made: {
            ...pick(b, ['scene', 'mood', 'film', 'brief', 'beats', 'win', 'lose']),
            looks: b.roles.map(r => r.look || spare.shift()), pics: b.roles.map(r => r.pics || ['', '', '', '']),
        },
    }
    return level ? { ...s, lv: levelFrom(s, whyFrom(b)) || { pt: 0, lv: 0, sum: 0, who: 0, key: 0, chars: 0, p: 0 } } : s
}

// ---- 給 Claude 的其他幾句話 ----
export const fixPrompt = (list) => `剛剛那本劇本有這些問題，請修好以後，重新給我完整的一段 JSON，不要說出劇情：\n${list.map(x => `- ${x}`).join('\n')}`
/** 給另一個對話：不看答案解一次，順便挑出不好讀的句子。只回代號，不會說出劇情。兇手劇本不給本子，因為本子裡就有答案 */
export function blindPrompt(b) {
    const part = [
        ...(b.kind === 'crime' ? [['四個角色', b.roles.map(r => `${r.name}：${r.see}`)], ...b.clues.map(c => [c.name, [c.text, ...c.say.map(x => `${c.on}說：「${bare(x)}」`)]])] : b.roles.map(r => [r.name, r.chapters.flat().map(bare)])),
        ...b.docs.map(d => [d.name, d.lines]),
    ]
    return `下面是一個推理遊戲的資料。請做兩件事。

一、只用這些資料推理，回答最後的三題。${b.kind === 'crime' ? '每個人說的都是真話，但是不會把全部的事說出來。' : ''}如果有一題不只一個答案說得通，那一題寫 0。
二、把每一句念過一遍。找出看不懂、要念第二次才懂、不知道在說誰，或不像平常說話的句子。

請不要說出劇情，也不要解釋。只回這兩行：
答案：2,4,1
不好讀：${part[0][0]} 3、${part[part.length - 1][0]} 2（都很好讀就寫「沒有」）

${part.map(([n, l]) => `【${n}】\n${l.map((t, i) => `${i + 1}. ${t}`).join('\n')}`).join('\n\n')}

${b.questions.map((q, i) => `第 ${i + 1} 題：${q.q}\n${q.options.map((o, k) => `${k + 1}. ${o}`).join('\n')}`).join('\n\n')}`
}
/** 試解的結果：對了幾題（找不到答案是 -1）、哪些句子不好讀 */
export function readBlind(b, text) {
    const a = /([0-4])\s*[,，、]\s*([0-4])\s*[,，、]\s*([0-4])/.exec(text), h = /不好讀\s*[：:]\s*(.+)/.exec(text)?.[1] || ''
    return { right: a ? b.questions.filter((q, i) => +a[i + 1] === q.answer + 1).length : -1, rough: /\d/.test(h) ? h.trim().slice(0, 300) : '' }
}
export const smoothPrompt = (rough) => `下面這些句子不好讀（名稱後面的數字是第幾句，從那一份的第一句開始算）：${rough}\n請照「好讀」的規則改寫，意思和線索都不能變。proof 裡引用到的原文也要一起改。改好以後，重新給我完整的一段 JSON，不要說出劇情。`
