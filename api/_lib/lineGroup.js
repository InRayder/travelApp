/**
 * LINE 群組裡的阿琵：有沒有叫到我、指定行程的卡片、把一對一的回覆改成群組用的。
 * 純函式；讀寫資料在 lineHandler.js。
 *
 * LINE 文件說群組裡只有「訊息」事件保證帶著是誰傳的，按按鈕不一定有。
 * 所以按鈕只認伺服器存的草稿（誰提的、哪個群組），不靠「誰按的」。
 */
import { card, CODE_CHARS, QUICK, say, SOFT, text } from './lineCore.js'

export const NAME = '阿琵'
const CODE = new RegExp(`^看這趟\\s*([${CODE_CHARS}]{4})[-\\s]?([${CODE_CHARS}]{4})$`)

/** 叫到阿琵才回傳要說的話：開頭寫「阿琵」，或 @ 阿琵；沒叫到回 null，其他人的聊天一律不理 */
export function calledText(message) {
    if (message?.type !== 'text') return null
    let t = String(message.text || ''), tagged = false
    const me = (message.mention?.mentionees || []).filter(m => m?.isSelf === true && Number.isInteger(m.index) && Number.isInteger(m.length))
    for (const m of [...me].sort((a, b) => b.index - a.index)) {
        t = `${t.slice(0, m.index)} ${t.slice(m.index + m.length)}`
        tagged = true
    }
    t = t.trim()
    const named = t.startsWith(NAME)
    if (!tagged && !named) return null
    if (named) t = t.slice(NAME.length).replace(/^[\s,，、:：~～!！]+/, '')
    // 只喊名字或 @ 我：一定要回；「阿琵好可愛」這種聽不懂的就不插嘴
    return { text: t.trim(), sure: tagged || !t.trim() }
}

export function readGroup(t) {
    const code = CODE.exec(t.toUpperCase())
    if (code) return { type: 'bind', code: code[1] + code[2] }
    if (/^(取消|中斷|取消行程|不要看了)$/.test(t)) return { type: 'unbind' }
    if (/^(換|切換|選|我的)行程$|^群組$/.test(t)) return { type: 'how' }
    return null
}

export const canEditTrip = (main, uid) => !!main && !main.trashed && (main.ownerId === uid || (!!main.memberIds?.includes(uid) && main.members?.[uid]?.canEdit === true))

const SEES = '群組裡每個人都問得到這趟的站名、時間、地點和交通，還有天氣、末班車、住宿的當地地址、約好的集合、誰到了，和想去的地方，之後加進來的人也可以。'
export const HOW = '要選行程：能編輯行程的人，先跟我一對一聊天傳「群組」，照著做就好。'
export const NOT_BOUND = `這個群組還沒選行程。\n${HOW}`
export const JOINED = `嗨，我是阿琵。選好行程後，大家都能在這裡 @ 我，或直接打「阿琵 今天」「阿琵 下一站」「阿琵 住哪」。\n\n${HOW}\n\n${SEES}除了有人開的早報，@ 我或叫我名字我才會回，其他聊天我不會記下來。`
export const GROUP_HELP = '叫我的時候 @ 我，或開頭打「阿琵」：\n阿琵 今天\n阿琵 下一站\n阿琵 住哪\n阿琵 天氣\n阿琵 回飯店\n阿琵 17:30 大廳集合\n阿琵 抽晚餐\n阿琵 拉麵 1200（記帳）\n阿琵 開早報（旅途中每天早上傳重點）\n\n不想讓群組看行程了，傳「阿琵 取消」。'

const item = (type, label, value) => ({ type: 'action', action: type === 'message' ? { type, label, text: value } : { type, label, data: value, displayText: label } })
const GROUP_QUICK = ['今天', '下一站', '住哪', '明天', '天氣', '回飯店', '集合', '抽晚餐'].map(t => item('message', t, `${NAME} ${t}`))

/** 一對一的回覆拿到群組用：下面的快速按鈕要帶名字，不然我不會理；「復原」「再抽一次」留著 */
export function forGroup(reply) {
    if (!reply?.quickReply) return reply
    const own = reply.quickReply.items.filter(i => !QUICK.items.includes(i))
    return { ...reply, quickReply: { items: [...own.map(i => i.action.type === 'message' ? item('message', i.action.label, `${NAME} ${i.action.text}`) : i), ...GROUP_QUICK] } }
}
export const groupSay = (t) => forGroup(say(t, true))

/** 一對一傳「群組」：列出能編輯的行程 */
export function groupMenu(trips) {
    const label = (t) => `${Number(t.startDate.slice(5, 7))}/${Number(t.startDate.slice(8))} ${t.title || '我的行程'}`
    return card({
        alt: '選要給群組看哪一趟', kicker: '群組', title: '要給群組看哪一趟？',
        body: [text('只列出你能編輯的行程。選了還不會給任何人看。', { size: 'xs', color: SOFT })],
        footer: trips.map(t => ({ type: 'button', style: 'link', height: 'sm', action: { type: 'postback', label: label(t).slice(0, 20), data: `group=${t.id}`, displayText: label(t).slice(0, 100) } })),
    })
}
export const readGroupPick = (data) => /^group=([A-Za-z0-9_-]{1,80})$/.exec(String(data || ''))?.[1] || ''

/** 選好之後：先講清楚誰看得到什麼，再給要傳到群組的那句話 */
export function shareCard(title, code, minutes) {
    const words = `${NAME} 看這趟 ${code.slice(0, 4)}-${code.slice(4)}`
    return {
        ...card({
            alt: `給群組看「${title}」：把「${words}」傳到群組`, kicker: '給群組看', title,
            body: [
                text(SEES, { weight: 'bold' }),
                text('看不到你在 App 記的花費、確認碼、備註和日記。', { size: 'xs', color: SOFT }),
                text('1. 先把阿琵邀進群組'),
                text(`2. 把這句傳到群組，要你自己傳：\n${words}`),
                text(`${minutes} 分鐘內有效，只能用一次。按鈕沒反應就自己複製上面那句。`, { size: 'xs', color: SOFT }),
            ],
            footer: [{ type: 'button', style: 'primary', height: 'sm', color: '#2E2C29', action: { type: 'uri', label: '選群組，傳出去', uri: `https://line.me/R/share?text=${encodeURIComponent(words)}` } }],
        }),
        quickReply: QUICK,
    }
}

// ---------- 群組記帳的按鈕：只帶草稿編號、幣別、付款人 ----------

export const packGroup = (action, d) => `g${action}:${JSON.stringify([d.id, d.currency, d.payer])}`
export function readGroupTap(data) {
    const s = String(data || '')
    const undo = /^gundo:(\d{1,40})$/.exec(s)
    if (undo) return { action: 'undo', id: undo[1] }
    const m = /^g(save|show):(\[.*\])$/s.exec(s)
    if (!m) return null
    try {
        const [id, currency, payer] = JSON.parse(m[2])
        return /^\d{1,40}$/.test(id) && /^[A-Z]{3}$/.test(currency) && typeof payer === 'string' ? { action: m[1], id, currency, payer } : null
    } catch { return null }
}
/** 記好了：復原也走草稿 */
export const savedInGroup = (reply, id) => {
    if (!reply?.quickReply?.items?.some(i => i.action.data?.startsWith('undo:'))) return forGroup(reply)
    return { ...reply, quickReply: { items: [item('postback', '復原', `gundo:${id}`), ...GROUP_QUICK] } }
}
