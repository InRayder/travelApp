/**
 * LINE 阿琵問得到的：集合、抽籤，天氣、回飯店和附近在 lineTrip.js。沒有寫任何東西，抽到的要自己在 App 排進去。
 * 群組也能問，所以卡片只有名稱、地點、時間、天氣和到了沒。
 */
import { drawLot, lotPool } from '../../shared/lots.js'
import { appUrl, button, card, mapUrl, QUICK, say, SOFT, text } from './lineCore.js'
import { meetCard, NO_MEET } from './lineMeet.js'
import { ASK_PLACE, backReply, NEAR_IN_GROUP, taxiReply, weatherReply } from './lineTrip.js'
import { isMeetOn } from './meetCore.js'

const docsOf = async (db, path) => (await db.collection(path).get()).docs.map(d => ({ ...d.data(), docId: d.id }))
const titleOf = (trip) => String(trip.title || '我的行程').slice(0, 60)

/** 「集合」：在哪、幾點、誰到了 */
async function meetReply(db, trip, { now, name }) {
    const docs = await docsOf(db, `trips/${trip.id}/meet`), m = docs.find(d => d.docId === '_main')
    return isMeetOn(m, now) ? meetCard(trip.main, m, Object.fromEntries(docs.map(d => [d.docId, d])), now, name) : say(NO_MEET, true)
}

/** 「抽晚餐」「抽咖啡」「抽景點」 */
export const lotKind = (t) => /咖啡|甜|下午茶/.test(t) ? 'cafe' : /景點|去哪|哪玩|哪裡玩/.test(t) ? 'spot' : 'meal'
const KIND_NAME = { meal: '吃的', cafe: '咖啡甜點', spot: '景點' }
const AGAIN = { meal: '抽吃的', cafe: '抽咖啡', spot: '抽景點' }

async function lotReply(db, trip, { origin, said, random }) {
    const kind = lotKind(said), guides = await docsOf(db, `trips/${trip.id}/guides`)
    const lots = lotPool({ guides: guides.map(g => ({ key: g._key || '', guide: g })), backups: trip.main.backups, days: trip.days }).filter(l => l.kind === kind)
    const got = drawLot(lots, [], random)
    if (!got) return say(`籤筒裡沒有${KIND_NAME[kind]}。先在 App 的「攻略」收幾個想去的，還沒排進行程的就會放進來。`, true)
    const again = { type: 'action', action: { type: 'message', label: '再抽一次', text: AGAIN[kind] } }
    return {
        ...card({
            alt: `阿琵抽到：${got.title}`, kicker: `${titleOf(trip)}・阿琵抽籤`, title: got.title,
            body: [
                ...(got.place && got.place !== got.title ? [text(got.place, { color: SOFT })] : []),
                text(`從 ${lots.length} 個還沒排的${KIND_NAME[kind]}裡抽的。還沒放進行程，要去的話到 App 排。`, { size: 'xs', color: SOFT }),
            ],
            footer: [button('開地圖', mapUrl({ title: [got.title, got.place !== got.title ? got.place : ''].filter(Boolean).join(' ') }), 'primary'), button('打開 Easy Trip', appUrl(origin, '/today'))],
        }),
        quickReply: { items: [again, ...QUICK.items] },
    }
}

const REPLIES = {
    meet: meetReply, lot: lotReply,
    weather: (_, trip, more) => weatherReply(trip, more), back: (_, trip, more) => backReply(trip, more), taxi: (_, trip, more) => taxiReply(trip, more),
    near: (_, __, { name }) => name ? say(NEAR_IN_GROUP, true) : ASK_PLACE,
}
/** 這裡會答的才回，其他回 null。name 是群組裡要先叫的名字，一對一是空的 */
export const playReply = (db, ask, trip, more) => REPLIES[ask]?.(db, trip, more) ?? null
