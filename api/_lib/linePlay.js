/**
 * LINE 阿琵的「集合」和「抽晚餐」：讀資料、排成卡片。沒有寫任何東西，抽到的要自己在 App 排進去。
 * 群組也能問，所以卡片只有名稱、地點、時間和到了沒。
 */
import { drawLot, lotPool } from '../../shared/lots.js'
import { appUrl, button, card, GOLD, mapUrl, QUICK, say, SOFT, text } from './lineCore.js'
import { isMeetOn, meetTime } from './meetCore.js'
import { memberName } from './pushActivity.js'

const docsOf = async (db, path) => (await db.collection(path).get()).docs.map(d => ({ ...d.data(), docId: d.id }))
const titleOf = (trip) => String(trip.title || '我的行程').slice(0, 60)

/** 「集合」：在哪、幾點、誰到了 */
async function meetReply(db, trip, { now, origin }) {
    const docs = await docsOf(db, `trips/${trip.id}/meet`), m = docs.find(d => d.docId === '_main')
    if (!isMeetOn(m, now)) return say('現在沒有約集合。在 App 的「今天」頁按「約集合」，選地點和時間就好。', true)
    const when = meetTime(m, now), min = Math.ceil((m.at - now) / 60_000)
    const left = min > 0 ? min < 100 ? `還有 ${min} 分鐘` : `還有 ${Math.round(min / 60)} 小時` : min > -1 ? '時間到了' : `過了 ${-min} 分鐘`
    const people = (trip.main.memberIds || []).map(uid => {
        const r = docs.find(d => d.docId === uid && d.meet === m.id)
        return `${memberName(trip.main, uid)}：${r?.s === 'here' ? '到了' : r?.s === 'late' ? `會晚 ${Number(r.min) || 10} 分` : '還沒回'}`
    })
    return card({
        alt: `${when} 集合：${String(m.place).slice(0, 60)}`, kicker: `${titleOf(trip)}・集合`, title: `${when} 集合`,
        body: [text(String(m.place).slice(0, 60), { weight: 'bold' }), text(left, { color: GOLD, weight: 'bold' }), ...people.slice(0, 12).map(p => text(p, { size: 'xs', color: SOFT }))],
        footer: [button('開地圖', mapUrl({ lat: m.lat, lng: m.lng, title: m.place }), 'primary'), button('我到了、會晚到', appUrl(origin, '/today'))],
    })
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

/** ask 是集合或抽籤才回，其他回 null */
export const playReply = (db, ask, trip, more) => ask === 'meet' ? meetReply(db, trip, more) : ask === 'lot' ? lotReply(db, trip, more) : null
