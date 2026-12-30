/**
 * LINE 阿琵：/api/line
 *
 * - POST（沒有 action）：LINE 傳來的訊息。先驗簽章，再認出是哪個 App 帳號；沒連接的人問不到任何行程
 * - POST ?action=status（需登入）：有沒有連接、還沒處理的東西
 * - POST ?action=code（需登入）：產生一次性代碼，10 分鐘內在 LINE 傳給阿琵就連起來
 * - POST ?action=unlink（需登入）：中斷，順便清掉還沒處理的東西
 * - POST ?action=file（需登入）：取回自己傳的檔案，直接從 LINE 拿，不留在這裡
 * - POST ?action=seen | remove（需登入）：看過了、不要了
 * - POST ?action=ungroup（需登入）：不再給某個群組看行程；指定的人和行程擁有者都可以
 *
 * 環境變數：LINE_CHANNEL_SECRET、LINE_CHANNEL_ACCESS_TOKEN（docs/cloud-setup.md）。
 * 只用「回覆」，不會用到官方帳號每月的則數；只有群組打開的早報是主動傳的（lineMorning.js，由 /api/push 的排程送）。
 *
 * Firestore（只有 Admin SDK 能讀寫，firestore.rules 的「其他一律禁止」已涵蓋）：
 *   lineCodes/{代碼的 sha256}   { uid, account, homeZone, expiresAt }
 *   lineLinks/{LINE 帳號的 sha256}  { uid, name, homeZone, tripId, createdAt, usedAt }
 *   lineInbox/{訊息編號}        { uid, kind, name, url, text, at, seen }
 *   lineGroupCodes/{代碼的 sha256}  { uid, lineId, tripId, homeZone, expiresAt }  給群組看哪一趟；跟連帳號的代碼分開放，拿來連帳號沒有用
 *   lineGroups/{群組編號的 sha256}  { uid, tripId, name, homeZone, createdAt, 開了早報才有：morning, chatId, morningSent }  uid 是指定的人，他不能編輯那趟了就失效
 *   lineDrafts/{訊息編號}       { uid, group, d, at }  群組裡還沒按「記下來」的帳，一天後清掉
 * 群組裡沒叫到阿琵的訊息，不存也不寫進紀錄。
 * 在 LINE 約的集合、按的「我到了」寫進 trips/{id}/meet，跟 App 同一份（lineMeet.js）。傳來的位置只拿來算遠近，不存。
 * 在 LINE 寫的日記、要買的寫進 trips/{id}/diary、checklists（lineNotes.js）
 * 在 LINE 記的帳寫進 trips/{id}/expenses/line-{訊息編號}，權限照 firestore.rules 的規則在這裡再檢查一次
 */
import { createHash, randomInt } from 'node:crypto'
import { getAdmin } from './firebaseAdmin.js'
import { RequestError } from './aiCore.js'
import { authenticate } from './authenticate.js'
import { overLimit } from './dailyLimit.js'
import { loadTrip, myTrips } from './myTrips.js'
import { answer, appUrl, CODE_CHARS, fileKind, pickTrip, QUICK, readText, say, tripClock, tripMenu, validSignature, validStart } from './lineCore.js'
import { draftOf, expenseDoc, peopleOk, readSpend, readSpent, readUndo, savedReply, spendCard, spendHelp, spentReply, unpack, whyNot } from './lineSpend.js'
import { doMeet, hereZone, readMeet } from './lineMeet.js'
import { nearLot, nearReply, readNear } from './lineTrip.js'
import { addToBuy, buyList, DIARY_HELP, NOTE_IN_GROUP, readNote, readNoteUndo, undoNote, writeDiary } from './lineNotes.js'
import { readMorning, setMorning } from './lineMorning.js'
import { calledText, canEditTrip, forGroup, GROUP_HELP, groupMenu, groupSay, HOW, JOINED, NAME, NOT_BOUND, packGroup, readGroup, readGroupPick, readGroupTap, savedInGroup, shareCard } from './lineGroup.js'
import { playReply } from './linePlay.js'
import { HOME_ZONE, validTimeZone } from '../../shared/reminders.js'

export const CODE_MINUTES = 10
/** 放著沒處理的，過幾天就清掉；LINE 自己也不會一直留著檔案 */
export const KEEP_DAYS = 14
export const MAX_ITEMS = 30
const MAX_BYTES = 15 * 1024 * 1024
const USED_EVERY_MS = 60 * 60_000
const MESSAGE_ID = /^\d{1,40}$/
const GROUP_ID = /^[a-f0-9]{64}$/
/** 群組裡的記帳卡片，過這麼久就不能按了 */
const DRAFT_MS = 86400_000
/** 屬於某個帳號的資料；中斷時整個清掉 */
const OWNED = ['lineLinks', 'lineCodes', 'lineInbox', 'lineGroupCodes', 'lineGroups', 'lineDrafts']

const hash = (s) => createHash('sha256').update(s).digest('hex')
const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const env = () => ({ secret: process.env.LINE_CHANNEL_SECRET || '', token: process.env.LINE_CHANNEL_ACCESS_TOKEN || '' })

function lineApi(path, token, init = {}, { host = 'api.line.me', timeout = 8000 } = {}) {
    return fetch(`https://${host}/v2/bot/${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, ...init.headers }, signal: AbortSignal.timeout(timeout) })
}

const mine = async (db, col, uid) => (await db.collection(col).where('uid', '==', uid).get()).docs
const drop = (docs) => Promise.all(docs.map(d => d.ref.delete()))
const forget = (db, uid, cols = OWNED) => Promise.all(cols.map(col => mine(db, col, uid).then(drop)))
const newCode = () => Array.from({ length: 8 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('')

// ---------- LINE 傳來的訊息 ----------

/** 「換行程」最多列幾趟 */
const MENU_TRIPS = 8

/** 指定的那一趟；結束了、刪了、已經不是成員就回 null，改由阿琵自己挑 */
async function chosenTrip(db, link, now) {
    if (!link.tripId) return null
    const main = (await db.doc(`trips/${link.tripId}`).get()).data()
    if (!main?.memberIds?.includes(link.uid) || main.trashed || !validStart(main.startDate)) return null
    const trip = await loadTrip(db, link.tripId, main)
    return trip.days.length && tripClock(trip, now, link.homeZone).phase !== 'after' ? trip : null
}

const currentTrip = async (db, link, now) => await chosenTrip(db, link, now) || pickTrip(await myTrips(db, link.uid, now, 1), now, link.homeZone)

const NO_TRIPS = '雲端上還沒有填好日期的行程。在 App 登入、把行程上傳雲端，我就看得到了。'

const openTrips = async (db, link, now, ok) => (await myTrips(db, link.uid, now, MENU_TRIPS, ok)).filter(t => t.days.length && tripClock(t, now, link.homeZone).phase !== 'after')
    .sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(0, MENU_TRIPS)

async function menu(db, link, now) {
    const trips = await openTrips(db, link, now)
    return trips.length ? tripMenu(trips, trips.some(t => t.id === link.tripId) ? link.tripId : '') : say('沒有正在進行或還沒出發的行程。', true)
}

/** 在選單點了一趟。內容是 LINE 傳回來的，還是要確認是不是成員 */
async function choose(db, linkRef, link, data, now) {
    const id = /^trip=([A-Za-z0-9_-]{0,80})$/.exec(String(data || ''))?.[1]
    if (id === undefined) return null
    if (id && !await chosenTrip(db, { ...link, tripId: id }, now)) return say('這趟已經結束，或你不在裡面了。傳「換行程」再選一次。', true)
    await linkRef.update({ tripId: id })
    const trip = await currentTrip(db, { ...link, tripId: id }, now)
    return say(id ? `好，現在看「${trip.title || '我的行程'}」。` : `好，我自己挑最近的${trip ? `，現在是「${trip.title || '我的行程'}」` : ''}。`, true)
}

/** 「拉麵 1200」：先給確認卡片，不寫任何東西 */
async function draftSpend(db, link, spend, id, now) {
    if (!MESSAGE_ID.test(id)) return null
    const trip = await currentTrip(db, link, now)
    if (!trip) return say(NO_TRIPS)
    const { main } = trip
    const no = whyNot(main, link.uid, spend.currency || main.settings?.currency || 'JPY')
    if (no) return say(no, true)
    const draft = draftOf(spend, { id, trip, main, uid: link.uid, now, homeZone: link.homeZone })
    return draft.error ? say(draft.error, true) : spendCard(draft, main)
}

/** 按了「記下來」或「改成別的幣別」。權限和結算在按的當下重新看；同一張卡按兩次也只有一筆 */
async function tapSpend(db, link, d, now, packer) {
    const tripRef = db.doc(`trips/${d.tripId}`), ref = db.doc(`trips/${d.tripId}/expenses/line-${d.id}`)
    return db.runTransaction(async tx => {
        const [main, old] = await Promise.all([tx.get(tripRef), tx.get(ref)]).then(([t, e]) => [t.data(), e.exists])
        if (!main?.memberIds?.includes(link.uid)) return say('你已經不在這趟行程裡了。', true)
        const no = whyNot(main, link.uid, d.currency)
        if (no) return say(no, true)
        if (old) return say('這筆已經記過了。要改的話，到 App 的記帳頁。', true)
        if (!peopleOk(d, main) || (d.action === 'save' && !d.payer)) return say('旅伴名單改過了，再傳一次給我。', true)
        if (d.action === 'show') return spendCard(d, main, packer)
        tx.set(ref, expenseDoc(d, main, link.uid, now))
        return savedReply(d, main)
    })
}

/** 復原剛記的那筆；被改過就不動，免得刪掉別人的修改 */
async function undoSpend(db, link, { tripId, id }) {
    const ref = db.doc(`trips/${tripId}/expenses/line-${id}`)
    return db.runTransaction(async tx => {
        const main = (await tx.get(db.doc(`trips/${tripId}`))).data(), e = (await tx.get(ref)).data()
        if (!e || e.createdBy !== link.uid || !main?.memberIds?.includes(link.uid)) return say('這筆已經不在了。', true)
        const no = whyNot(main, link.uid, e.currency)
        if (no) return say(no, true)
        if (e.updatedAt !== new Date(e._o).toISOString()) return say('這筆在 App 改過了，請到記帳頁刪除。', true)
        tx.delete(ref)
        return say(`復原了，「${e.title}」沒有記。`, true)
    })
}

const HELLO = '嗨，我是阿琵。可以這樣跟我說：\n「今天」「下一站」「住哪」看行程\n「天氣」看那天的天氣和警報\n「回飯店」看末班車，給司機看地址\n「附近」找離你最近、還沒去的\n「17:30 大廳集合」約旅伴，「集合」看誰到了\n「抽晚餐」幫你抽一個\n「拉麵 1200」「小美付 拉麵 1200 不含阿本」記帳，「今天花多少」\n「日記 今天風好大」寫一句日記\n「買 眼藥水、明太子」記要買的，「要買什麼」\n「換行程」選要看哪一趟\n\n也可以把訂單 PDF、截圖、網頁連結傳給我，我先幫你收著，打開 App 再放進行程。\n\n想讓旅伴群組也能問我，傳「群組」。'
const NOT_LINKED = '還沒連到你的 Easy Trip。打開 App 的「設定 → 已連接的服務 → 連接 LINE」，拿到代碼後傳給我。'

/** 約集合、回報。旅伴的推播等回覆完再送 */
async function meetSay(db, trip, uid, want, { now, tz, homeZone, name, later }) {
    const { reply, kind } = await doMeet(db, trip, uid, want, { now, tz, homeZone, name })
    if (kind) later.push(tellMates(db, trip.id, uid, kind).catch(e => console.warn('line meet notify failed', e?.message)))
    return reply
}
async function tellMates(db, tripId, uid, kind, id) {
    // 有約集合、寫日記才載入，平常問行程不用等它
    const { pushSender } = await import('./pushHandler.js')
    const { notifyActivity } = await import('./pushActivity.js')
    const push = pushSender(db)
    if (push) await notifyActivity(db, { tripId, uid, kind, id }, push)
}

/** 花多少、日記、要買的：都是自己的事，只在一對一 */
async function privateReply(db, trip, link, { note, spent }, id, { now, origin, later }) {
    const { uid, homeZone } = link
    if (spent) return spentReply((await db.collection(`trips/${trip.id}/expenses`).get()).docs.map(d => d.data()), trip, uid, spent, { now, origin, homeZone })
    if (note.type === 'list') return buyList(db, trip, uid, { origin })
    if (note.type === 'buy') return addToBuy(db, trip, uid, note, { id, now })
    const { reply, created } = await writeDiary(db, trip, uid, note.text, { now, homeZone })
    if (created) later.push(tellMates(db, trip.id, uid, 'diary', created).catch(e => console.warn('line diary notify failed', e?.message)))
    return reply
}

/** 用代碼把 LINE 和 App 帳號連起來。同時傳兩次也只有一次會成功 */
async function connect(db, lineId, code, name, now) {
    const codeRef = db.doc(`lineCodes/${hash(code)}`), linkRef = db.doc(`lineLinks/${lineId}`)
    const result = await db.runTransaction(async tx => {
        const found = (await tx.get(codeRef)).data(), old = (await tx.get(linkRef)).data()
        if (!found || found.expiresAt < now) return { error: '這個代碼不對，或已經過期了。到 App 再拿一個新的。' }
        if (old && old.uid !== found.uid) return { error: '這個 LINE 已經連著另一個 Easy Trip 帳號。先傳「中斷」給我，再傳一次代碼。' }
        tx.delete(codeRef)
        tx.set(linkRef, { uid: found.uid, name, homeZone: found.homeZone, tripId: '', createdAt: now, usedAt: now })
        return found
    })
    if (result.error) return say(result.error)
    // 一個 App 帳號只連一個 LINE，換手機號碼或換帳號時舊的就失效
    await drop((await mine(db, 'lineLinks', result.uid)).filter(d => d.id !== lineId))
    return say(`連好了，這是「${result.account}」的行程。不是你的帳號的話，傳「中斷」給我。\n\n${HELLO}`, true)
}

/** 記到「待確認」；訊息編號當文件名，LINE 重送也不會多一筆 */
async function keep(db, uid, id, item, origin, now) {
    if (!MESSAGE_ID.test(id)) return null
    const docs = await mine(db, 'lineInbox', uid)
    const old = docs.filter(d => d.data().at < now - KEEP_DAYS * 86400_000)
    await drop(old)
    if (docs.length - old.length >= MAX_ITEMS && !docs.some(d => d.id === id)) return say(`已經有 ${MAX_ITEMS} 份等你看了。先打開 App 的「放進來」處理一下，再傳給我。`)
    await db.doc(`lineInbox/${id}`).set({ uid, name: '', url: '', text: '', seen: false, at: now, ...item })
    const what = item.kind === 'link' ? '連結' : item.kind === 'image' && !item.name ? '圖片' : `「${item.name}」`
    return {
        type: 'template', altText: `收到${what}，打開 App 再放進行程`,
        template: { type: 'buttons', text: `收到${what.slice(0, 60)}。\n還沒放進行程，打開 App 看過再放。`, actions: [{ type: 'uri', label: '打開 Easy Trip', uri: appUrl(origin, '/share') }] },
    }
}

// ---------- 群組 ----------

/** 一對一選了要給群組看的行程：給一句只能自己傳、只能用一次的話 */
async function offerGroup(db, lineId, link, tripId, now) {
    const main = (await db.doc(`trips/${tripId}`).get()).data()
    if (!canEditTrip(main, link.uid)) return say('你不能編輯這趟，或它已經不在了。傳「群組」再選一次。', true)
    await forget(db, link.uid, ['lineGroupCodes'])
    const code = newCode()
    await db.doc(`lineGroupCodes/${hash(code)}`).set({ uid: link.uid, lineId, tripId, homeZone: link.homeZone, expiresAt: now + CODE_MINUTES * 60_000 })
    return shareCard(String(main.title || '我的行程').slice(0, 60), code, CODE_MINUTES)
}

/** 在群組傳了那句話。要是同一個人傳的，也還能編輯那趟 */
async function bindGroup(db, groupRef, source, code, token, now) {
    if (!source.userId) return say('這裡看不出是誰傳的，請用手機的 LINE 再傳一次。')
    const codeRef = db.doc(`lineGroupCodes/${hash(code)}`)
    const result = await db.runTransaction(async tx => {
        const found = (await tx.get(codeRef)).data()
        if (!found || found.expiresAt < now) return { error: `這句話已經用過或過期了。\n${HOW}` }
        if (found.lineId !== hash(source.userId)) return { error: '要由選行程的那個人自己傳。' }
        const main = (await tx.get(db.doc(`trips/${found.tripId}`))).data()
        if (!canEditTrip(main, found.uid)) return { error: '你不能編輯這趟，或它已經不在了。' }
        tx.delete(codeRef)
        tx.set(groupRef, { uid: found.uid, tripId: found.tripId, name: '', homeZone: found.homeZone, createdAt: now })
        return { title: String(main.title || '我的行程').slice(0, 60) }
    })
    if (result.error) return say(result.error)
    // 名稱只用來在 App 認出是哪個群組，拿不到就算了
    const info = source.type === 'group' ? await lineApi(`group/${source.groupId}/summary`, token).then(r => r.ok ? r.json() : null).catch(() => null) : null
    if (info?.groupName) await groupRef.update({ name: String(info.groupName).slice(0, 60) }).catch(() => {})
    return groupSay(`好，這個群組現在看「${result.title}」。每個人都問得到站名、時間、地點、交通、天氣、住宿地址、集合和想去的地方。\n\n${GROUP_HELP}`)
}

/** 這個群組看的那一趟；指定的人不能編輯了、行程刪了，就當作沒指定 */
async function groupTrip(db, groupRef) {
    const group = (await groupRef.get()).data()
    if (!group) return null
    const main = (await db.doc(`trips/${group.tripId}`).get()).data()
    if (canEditTrip(main, group.uid)) return { group, main }
    // 在回收桶：先當作沒有，還原後不用重新設定
    if (main?.trashed) return null
    await groupRef.delete()
    return null
}

const linkOf = async (db, userId) => userId ? (await db.doc(`lineLinks/${hash(userId)}`).get()).data() : null

async function unbindGroup(db, groupRef, { group, main }, userId) {
    const link = await linkOf(db, userId)
    if (!link || (link.uid !== group.uid && !main.memberIds?.includes(link.uid))) return say('要由這趟行程的成員、而且連接過 LINE 的人取消。你也可以直接把我移出群組。')
    await groupRef.delete()
    return say('好，這個群組看不到行程了。聊天室裡之前的回覆還在，要自己收回或刪除。')
}

async function draftInGroup(db, groupRef, { group, main }, spend, message, userId, now) {
    if (!MESSAGE_ID.test(message.id)) return null
    if (!userId) return say('這裡看不出是誰傳的，請用手機的 LINE 再傳一次。')
    const link = await linkOf(db, userId)
    if (!link) return say('要先認得你才能記帳：加我好友，再到 App 的「設定 → 已連接的服務 → 連接 LINE」。也可以請連好的旅伴記，按「換人付」選你。')
    const trip = await loadTrip(db, group.tripId, main)
    if (!validStart(trip.startDate) || !trip.days.length) return say(NO_DATE)
    const no = whyNot(main, link.uid, spend.currency || main.settings?.currency || 'JPY')
    if (no) return groupSay(no)
    const d = draftOf(spend, { id: message.id, trip, main, uid: link.uid, now, homeZone: group.homeZone })
    if (d.error) return groupSay(d.error)
    await drop((await mine(db, 'lineDrafts', link.uid)).filter(x => x.data().at < now - DRAFT_MS))
    await db.doc(`lineDrafts/${message.id}`).set({ uid: link.uid, group: groupRef.id, d, at: now })
    return forGroup(spendCard(d, main, packGroup))
}

/** 群組裡約集合、回報。時區要讀了行程才知道，所以這裡再看一次那句話 */
async function meetInGroup(db, { group, main }, said, userId, now, later) {
    if (!userId) return say('這裡看不出是誰傳的，請用手機的 LINE 再傳一次。')
    const link = await linkOf(db, userId)
    if (!link) return groupSay('要先認得你才能約和回報：加我好友，再到 App 的「設定 → 已連接的服務 → 連接 LINE」。只是想看約在哪，說「阿琵 集合」就好。')
    const trip = await loadTrip(db, group.tripId, main)
    if (!validStart(trip.startDate) || !trip.days.length) return say(NO_DATE)
    const tz = hereZone(trip, now, group.homeZone)
    return forGroup(await meetSay(db, trip, link.uid, readMeet(said, now, tz), { now, tz, homeZone: group.homeZone, name: `${NAME} `, later }))
}

/** 群組裡按了記帳卡片。誰按都算提的人記的：權限照提的人看，內容也只能換幣別和付款人 */
async function tapInGroup(db, groupRef, now, tap) {
    const draft = (await db.doc(`lineDrafts/${tap.id}`).get()).data()
    const bound = draft?.group === groupRef.id && draft.at >= now - DRAFT_MS && await groupTrip(db, groupRef)
    if (!bound || bound.group.tripId !== draft.d.tripId) return groupSay('這張卡片已經不能用了，再傳一次給我。')
    const who = { uid: draft.uid }
    if (tap.action === 'undo') return forGroup(await undoSpend(db, who, draft.d))
    return savedInGroup(await tapSpend(db, who, { ...draft.d, ...tap }, now, packGroup), tap.id)
}

const NO_DATE = '這趟還沒填出發日，或還沒有任何一天。到 App 填好再問我。'

/** 群組、多人聊天室：叫到我才回 */
async function handleGroup(ev, { db, token, origin, now, later }) {
    const source = ev.source, id = source.groupId || source.roomId
    if (!id) return null
    const groupRef = db.doc(`lineGroups/${hash(id)}`)
    if (ev.type === 'join') return say(JOINED)
    if (ev.type === 'leave') {
        await groupRef.delete()
        return null
    }
    const tap = ev.type === 'postback' ? readGroupTap(ev.postback?.data) : null
    const called = ev.type === 'message' ? calledText(ev.message) : null
    if (!tap && !called) return null
    const morning = called && readMorning(called.text)
    // 花多少、日記、要買的不在群組講；「阿琵 買 …」這種也要說一聲，不然會以為記了
    const own = called && !morning && (readSpent(called.text) ? '花了多少，請一對一問我，不在群組講。' : readNote(called.text) ? NOTE_IN_GROUP : '')
    const meeting = called && !morning && !own && readMeet(called.text, now, HOME_ZONE)
    const want = called && !meeting && readGroup(called.text), read = called && readText(called.text)
    const spend = called && !want && !meeting && ['help', 'ask'].includes(read.type) ? readSpend(called.text) : null
    // 聽不懂、又不是特地叫我的，不插嘴
    if (called && !morning && !own && !want && !meeting && !spend && read.type !== 'ask' && called.text !== '記帳' && !called.sure) return null

    if (await overLimit(db, `group-${groupRef.id.slice(0, 32)}`, 'line', later)) return say('今天在這裡問太多次了，明天再來。行程可以直接打開 App 看。')
    if (tap) return tapInGroup(db, groupRef, now, tap)
    if (want?.type === 'bind') return bindGroup(db, groupRef, source, want.code, token, now)
    if (want?.type === 'how') return say(HOW)
    const bound = await groupTrip(db, groupRef)
    if (!bound) return say(NOT_BOUND)
    if (own) return groupSay(own)
    if (morning) {
        const [trip, link] = await Promise.all([loadTrip(db, bound.group.tripId, bound.main), linkOf(db, source.userId)])
        if (!validStart(trip.startDate) || !trip.days.length) return say(NO_DATE)
        return forGroup({ ...await setMorning(groupRef, { group: bound.group, trip, link, on: morning.on, chatId: id, now }), quickReply: QUICK })
    }
    if (want?.type === 'unbind') return unbindGroup(db, groupRef, bound, source.userId)
    if (meeting) return meetInGroup(db, bound, called.text, source.userId, now, later)
    if (spend) return draftInGroup(db, groupRef, bound, spend, ev.message, source.userId, now)
    if (read.type !== 'ask') return groupSay(GROUP_HELP)
    const trip = await loadTrip(db, bound.group.tripId, bound.main)
    if (!validStart(trip.startDate) || !trip.days.length) return say(NO_DATE)
    return forGroup(await playReply(db, read.ask, trip, { now, origin, said: called.text, homeZone: bound.group.homeZone, name: `${NAME} ` }) || answer(read.ask, trip, { now, origin, homeZone: bound.group.homeZone }))
}

/** 一個事件要回什麼；回 null 就不出聲 */
async function handleEvent(ev, ctx) {
    const { db, token, origin, now, later } = ctx, userId = ev.source?.userId
    if (['group', 'room'].includes(ev.source?.type)) return handleGroup(ev, ctx)
    if (ev.source?.type !== 'user') return null
    if (!userId) return null
    const lineId = hash(userId), linkRef = db.doc(`lineLinks/${lineId}`)

    // 封鎖或刪好友：當成中斷
    if (!['follow', 'unfollow', 'message', 'postback'].includes(ev.type)) return null
    if (ev.type === 'postback' || ['text', 'location'].includes(ev.message?.type)) later.push(showLoading(userId, token))
    const link = (await linkRef.get()).data()
    const unlink = () => Promise.all([linkRef.delete(), forget(db, link.uid)])
    if (ev.type === 'unfollow') {
        if (link) await unlink()
        return null
    }
    if (ev.type === 'follow') return say(link ? HELLO : `嗨，我是阿琵。\n${NOT_LINKED}`, !!link)

    const m = ev.message || {}
    const want = m.type === 'text' ? readText(m.text) : null
    if (want?.type === 'code') {
        const profile = await lineApi(`profile/${userId}`, token).then(r => r.ok ? r.json() : null).catch(() => null)
        return connect(db, lineId, want.code, String(profile?.displayName || '').slice(0, 40), now)
    }
    if (!link) return say(NOT_LINKED)
    if (want?.type === 'unlink') {
        await unlink()
        return say('已經中斷，我看不到你的行程了。還沒處理的檔案和連結也清掉了。你指定過的群組也不能再問。')
    }
    // 日記裡什麼字都可能有，先看是不是日記，免得被當成約集合或問行程
    const note = m.type === 'text' ? readNote(m.text) : null, spent = m.type === 'text' ? readSpent(m.text) : null
    if (note?.type === 'diaryHelp') return say(DIARY_HELP, true)
    const own = note || spent ? { note, spent } : null
    const meeting = !own && m.type === 'text' && readMeet(m.text, now, HOME_ZONE)
    // 問行程最常用：一邊查次數一邊讀行程，不用等兩輪
    const near = ev.type === 'postback' ? readNear(ev.postback?.data) : m.type === 'location' && Number.isFinite(m.latitude) && Number.isFinite(m.longitude) ? { lat: m.latitude, lng: m.longitude } : null
    const reading = own || meeting || near || (want?.type === 'ask' && !readSpend(m.text)) ? currentTrip(db, link, now) : null
    reading?.catch(() => {})
    if (await overLimit(db, link.uid, 'line', later)) return say('今天問太多次了，明天再來。行程可以直接打開 App 看。')
    // 剛好同時中斷時 update 會失敗，不會把刪掉的連結寫回來
    if (now - (link.usedAt || 0) > USED_EVERY_MS) later.push(linkRef.update({ usedAt: now }).catch(() => {}))

    if (own || meeting || near) {
        const trip = await reading
        if (!trip) return say(NO_TRIPS)
        if (own) return privateReply(db, trip, link, own, m.id, { now, origin, later })
        if (near) return (ev.type === 'postback' ? nearLot : nearReply)(db, trip, near, { now, origin, homeZone: link.homeZone })
        const tz = hereZone(trip, now, link.homeZone)
        return meetSay(db, trip, link.uid, readMeet(m.text, now, tz), { now, tz, homeZone: link.homeZone, name: '', later })
    }
    if (want?.type === 'link') return keep(db, link.uid, m.id, { kind: 'link', url: want.url, text: want.text }, origin, now)
    if (ev.type === 'postback') {
        const data = ev.postback?.data, spend = unpack(data), undo = readUndo(data), group = readGroupPick(data), noteUndo = readNoteUndo(data)
        if (noteUndo) return undoNote(db, link.uid, noteUndo, now)
        if (group) return offerGroup(db, lineId, link, group, now)
        return spend ? tapSpend(db, link, spend, now) : undo ? undoSpend(db, link, undo) : choose(db, linkRef, link, data, now)
    }
    // 「今天午餐 1200」是記帳，不是在問今天
    if (want?.type === 'help' || want?.type === 'ask') {
        const spend = readSpend(m.text)
        if (spend) return draftSpend(db, link, spend, m.id, now)
        if (m.text.trim() === '記帳') return spendHelp()
    }
    if (want?.type === 'trips') return menu(db, link, now)
    if (want?.type === 'groups') {
        const trips = await openTrips(db, link, now, main => canEditTrip(main, link.uid))
        return trips.length ? groupMenu(trips) : say('沒有你能編輯、正在進行或還沒出發的行程。', true)
    }
    if (want?.type === 'ask') {
        const trip = await reading
        if (!trip) return say(NO_TRIPS)
        return await playReply(db, want.ask, trip, { now, origin, said: m.text, homeZone: link.homeZone, name: '' }) || answer(want.ask, trip, { now, origin, homeZone: link.homeZone })
    }
    if (m.type === 'image') {
        const reply = await keep(db, link.uid, m.id, { kind: 'image' }, origin, now)
        // 一次傳好幾張只回最後一張，不洗版
        return m.imageSet?.total > m.imageSet?.index ? null : reply
    }
    if (m.type === 'file') {
        const name = String(m.fileName || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 100), kind = fileKind(name)
        if (!kind) return say('我只收 PDF、行事曆檔（.ics）和圖片。')
        if (m.fileSize > MAX_BYTES) return say('這個檔案超過 15 MB，太大了。可以改傳截圖。')
        return keep(db, link.uid, m.id, { kind, name }, origin, now)
    }
    return say(HELLO, true)
}

/** 一對一聊天先顯示「正在輸入」的動畫，回覆一到就消失；群組不支援。失敗也沒關係 */
const showLoading = (chatId, token) => lineApi('chat/loading/start', token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatId, loadingSeconds: 10 }) }, { timeout: 3000 }).catch(() => {})

async function webhook(request, { secret, token }) {
    const raw = Buffer.from(await request.arrayBuffer())
    if (!validSignature(raw, request.headers.get('x-line-signature'), secret)) return json(401, { error: 'bad_signature' })
    const { events } = JSON.parse(raw.toString('utf8'))
    // LINE 的「Verify」按鈕會送空的 events，回 200 就算通過
    if (!Array.isArray(events) || !events.length) return json(200, {})
    const { db } = getAdmin()
    const ctx = { db, token, origin: new URL(request.url).origin.replace(/^http:/, 'https:'), now: Date.now(), later: [] }
    for (const ev of events) {
        let reply
        try {
            reply = await handleEvent(ev, ctx)
        } catch (e) {
            console.error('line event error', String(e?.message || e).slice(0, 200))
            reply = say('現在讀不到資料，等一下再傳一次。')
        }
        if (!reply || !ev.replyToken) continue
        try {
            const res = await lineApi('message/reply', token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ replyToken: ev.replyToken, messages: [reply] }) })
            if (!res.ok) console.error('line reply failed', res.status, (await res.text()).slice(0, 300))
        } catch (e) {
            console.error('line reply failed', e?.message)
        }
        // 只記時間，不記內容：傳出去到回覆好、其中處理花了多少
        const done = Date.now()
        console.log(`line ${ev.type} total=${ev.timestamp ? done - ev.timestamp : '?'}ms handle=${done - ctx.now}ms`)
    }
    // 先回覆再等這些寫完，函式一結束就可能被停掉
    await Promise.all(ctx.later)
    return json(200, {})
}

// ---------- App 來問的 ----------

/** Firestore 的 in 一次最多 30 個 */
const IN_MAX = 30

/** 旅伴把我的行程開給哪些群組看；開的人已經不能編輯的，群組也問不到了，不用列 */
async function groupsOnMyTrips(db, uid) {
    const trips = new Map((await db.collection('trips').where('ownerId', '==', uid).get()).docs.map(d => [d.id, d.data()])), ids = [...trips.keys()]
    const found = await Promise.all(Array.from({ length: Math.ceil(ids.length / IN_MAX) }, (_, i) =>
        db.collection('lineGroups').where('tripId', 'in', ids.slice(i * IN_MAX, (i + 1) * IN_MAX)).get()))
    return found.flatMap(s => s.docs).map(d => ({ id: d.id, ...d.data() })).filter(g => g.uid !== uid && canEditTrip(trips.get(g.tripId), g.uid)).map(g => {
        const main = trips.get(g.tripId)
        return { id: g.id, name: g.name, trip: String(main.title || ''), by: String(main.members?.[g.uid]?.name || '旅伴').slice(0, 40), createdAt: g.createdAt, morning: !!g.morning }
    })
}

async function status(db, uid, now) {
    const [[links, items, groups], others] = await Promise.all([Promise.all(['lineLinks', 'lineInbox', 'lineGroups'].map(col => mine(db, col, uid))), groupsOnMyTrips(db, uid)])
    const link = links[0]?.data()
    const titles = await Promise.all(groups.map(async g => String((await db.doc(`trips/${g.data().tripId}`).get()).data()?.title || '')))
    return {
        ready: true,
        link: link ? { name: link.name, createdAt: link.createdAt, usedAt: link.usedAt } : null,
        groups: [...groups.map((g, i) => ({ id: g.id, name: g.data().name, trip: titles[i], by: '', createdAt: g.data().createdAt, morning: !!g.data().morning })), ...others].sort((a, b) => b.createdAt - a.createdAt),
        items: items.map(d => ({ id: d.id, ...d.data() })).filter(i => i.at >= now - KEEP_DAYS * 86400_000)
            .sort((a, b) => b.at - a.at).map(({ id, kind, name, url, text, at, seen }) => ({ id, kind, name, url, text, at, seen })),
    }
}

async function createCode(db, user, body, token, now) {
    const res = await lineApi('info', token).catch(() => null)
    const bot = res?.ok ? await res.json() : null
    if (!bot?.basicId) throw new RequestError(502, 'line_unreachable', '連不上 LINE，等一下再試')
    if (await overLimit(db, user.uid, 'line')) throw new RequestError(429, 'quota', '今天試太多次了，明天再試')
    await drop(await mine(db, 'lineCodes', user.uid))
    const code = newCode()
    const expiresAt = now + CODE_MINUTES * 60_000
    await db.doc(`lineCodes/${hash(code)}`).set({
        uid: user.uid, account: String(user.name || 'Easy Trip').slice(0, 40),
        homeZone: validTimeZone(body.homeZone) ? body.homeZone : HOME_ZONE, expiresAt,
    })
    return { code: `${code.slice(0, 4)}-${code.slice(4)}`, expiresAt, botId: bot.basicId }
}

async function myItem(db, uid, id) {
    if (!MESSAGE_ID.test(id)) throw new RequestError(400, 'bad_request', '沒有指定是哪一份')
    const ref = db.doc(`lineInbox/${id}`), item = (await ref.get()).data()
    if (item?.uid !== uid) throw new RequestError(404, 'not_found', '這一份已經不在了')
    return { ref, item }
}

async function sendFile(db, uid, id, token) {
    const { item } = await myItem(db, uid, id)
    if (item.kind === 'link') throw new RequestError(400, 'bad_request', '這一份是連結')
    const res = await lineApi(`message/${id}/content`, token, {}, { host: 'api-data.line.me', timeout: 30_000 })
    if (res.status === 404 || res.status === 410) throw new RequestError(410, 'expired', 'LINE 已經把這個檔案刪掉了，請再傳一次給阿琵')
    if (!res.ok) throw new RequestError(502, 'line_unreachable', '現在拿不到檔案，等一下再試')
    return new Response(res.body, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } })
}

const ACTIONS = ['status', 'code', 'unlink', 'file', 'seen', 'remove', 'ungroup']

export default async function handler(request) {
    try {
        const keys = env(), ready = !!(keys.secret && keys.token)
        const action = new URL(request.url).searchParams.get('action') || ''
        if (!action) return ready ? await webhook(request, keys) : json(503, { error: 'not_configured' })
        if (!ACTIONS.includes(action)) throw new RequestError(404, 'not_found', 'Not found')

        let admin
        try {
            admin = getAdmin()
        } catch (e) {
            console.error('Firebase Admin init failed:', e?.message)
            throw new RequestError(503, 'not_configured', '連接 LINE 需要先設定 FIREBASE_SERVICE_ACCOUNT')
        }
        const { db } = admin, now = Date.now()
        const user = await authenticate(request.headers.get('authorization'), admin), { uid } = user
        const body = JSON.parse(await request.text() || '{}') || {}, id = String(body.id || '')
        // 金鑰拿掉之後，還是要能中斷、刪資料
        if (action === 'unlink') {
            await forget(db, uid)
            return json(200, { ok: true })
        }
        if (action === 'ungroup') {
            const ref = GROUP_ID.test(id) && db.doc(`lineGroups/${id}`), group = ref && (await ref.get()).data()
            const ok = group && (group.uid === uid || (await db.doc(`trips/${group.tripId}`).get()).data()?.ownerId === uid)
            if (!ok) throw new RequestError(404, 'not_found', '這個群組已經取消了')
            await ref.delete()
            return json(200, { ok: true })
        }
        if (!ready) {
            if (action === 'status') return json(200, { ready: false, link: null, groups: [], items: [] })
            throw new RequestError(503, 'not_configured', '這個網站還沒開通 LINE')
        }
        if (action === 'status') return json(200, await status(db, uid, now))
        if (action === 'code') return json(200, await createCode(db, user, body, keys.token, now))
        if (action === 'file') return await sendFile(db, uid, id, keys.token)
        const { ref } = await myItem(db, uid, id)
        await (action === 'seen' ? ref.update({ seen: true }) : ref.delete())
        return json(200, { ok: true })
    } catch (e) {
        if (e instanceof RequestError) return json(e.status, { error: e.code, message: e.message })
        console.error('line endpoint error', String(e?.message || e).slice(0, 200))
        return json(500, { error: 'internal', message: '伺服器發生錯誤，請再試一次' })
    }
}
