/**
 * 連接器的「開新行程」：在聊天裡排好整趟，存成草稿，使用者在 App 看過、按「建立行程」才會有。
 * 存的是「對一趟空白行程的修改」，所以預覽和建立都用原本套用修改那一套（src/utils/tripProposal.ts）。
 */
import { z } from 'zod'
import { SCOPES } from '../../shared/connector.js'
import { flightKey } from '../../shared/flightStop.js'
import { addDays } from '../../shared/reminders.js'
import { guideFields, guideName, newGuide, newItem, newItemFields } from './mcpLists.js'
import { date, flightChange, flightFields, newStopFields, stopChange, trainChange, trainFields } from './mcpStops.js'
import { clean, saveChanges, ToolError } from './mcpTrip.js'

export const NEW_TRIP_MAX = { days: 30, stops: 200, guides: 30, items: 60 }

const oneDay = z.strictObject({
    stops: z.array(z.discriminatedUnion('type', [
        z.strictObject({ type: z.literal('stop'), ...newStopFields }),
        z.strictObject({ type: z.literal('flight'), ...flightFields }),
    ])).max(20).describe('照時間排。空的一天就給空陣列'),
    last_train: z.strictObject(trainFields).optional(),
})

async function proposeTrip({ title, start_date, country, city, people, reason, days, guides = [], checklist = [], draft_id }, ctx) {
    const today = new Date(ctx.now).toISOString().slice(0, 10)
    if (addDays(start_date, 0) !== start_date) throw new ToolError(`沒有 ${start_date} 這一天。`)
    // 差一天是時差
    if (start_date < addDays(today, -1)) throw new ToolError(`今天是 ${today}，出發日已經過了，年份對嗎？`)
    if (days.reduce((n, d) => n + d.stops.length, 0) > NEW_TRIP_MAX.stops) throw new ToolError(`一趟最多 ${NEW_TRIP_MAX.stops} 站。`)
    const names = guides.map(g => g.name), twice = names.find((n, i) => names.indexOf(n) !== i)
    if (twice) throw new ToolError(`攻略「${twice}」出現兩次，請合成一項。`)
    const flights = new Set()
    const changes = days.flatMap((d, day) => {
        const at = { day, start: start_date, count: days.length, today }
        return [...d.stops.map(s => {
            if (s.type === 'stop') return stopChange(s, at)
            const key = `${day} ${flightKey(s.flight_no)}`
            if (flights.has(key)) throw new ToolError(`第 ${day + 1} 天的 ${flightKey(s.flight_no)} 出現兩次。`)
            flights.add(key)
            return flightChange(s, at)
        }), ...(d.last_train ? [trainChange(d.last_train, at)] : [])]
    })
    if (!changes.length) throw new ToolError('整趟都是空的，至少要有一站。')
    const review_url = await saveChanges(ctx, {
        tripId: '', title, reason, replaces: draft_id, newTrip: clean({ title, startDate: start_date, days: days.length, country, city, people }),
        // 攻略先放，同名的站才連得起來
        changes: [...guides.map(newGuide), ...changes, ...checklist.map(newItem)],
    })
    const unpinned = changes.filter(c => c.type === 'add' && c.set.category !== 'flight' && c.set.lat === undefined).map(c => c.set.title)
    return {
        status: 'waiting_for_user', review_url, draft_id: review_url.split('p=')[1],
        ...(unpinned.length ? { no_pin: unpinned } : {}),
        message: (unpinned.length ? 'no_pin 列的站沒有 lat、lng，不會出現在地圖上。查得到的話補上，用同一個 draft_id 再送一次。' : '')
            + '行程還沒有建立。請把 review_url 給使用者，他看過、按「建立行程」才會有。使用者想再改，就改好整份、帶著 draft_id 再送一次，給新的連結。建立之後用 list_trips 拿 trip_id，之後的修改用 propose_changes。',
    }
}

export const NEW_TRIP_TOOL = {
    name: 'propose_trip', scope: SCOPES.propose, run: proposeTrip,
    config: {
        title: '開新行程',
        description: '使用者要一趟新的行程時，把整趟排好送進 App。先在對話裡問清楚去哪裡、哪幾天、幾個人、步調和一定要去的地方，排好給使用者看過大概，再用這個送出。不會直接建立，使用者在 App 預覽、按「建立行程」才會有。要改已經有的行程用 propose_changes，不要用這個。每一站查得到就給 lat、lng 和怎麼到；營業時間、公休日要查過；午餐、晚餐也排進去。還沒訂的機票不要編班次，先不放。沒排進去但想去的放 guides。App 會自動加基本的行前清單，checklist 只放這趟特別需要的。',
        inputSchema: z.object({
            title: z.string().trim().min(1).max(40).describe('行程名稱，例如「九州溫泉五天」'),
            start_date: date.describe('出發那天，YYYY-MM-DD'),
            country: z.string().trim().min(1).max(20).describe('國家的中文名稱，例如「日本」'),
            city: z.string().trim().max(30).optional().describe('主要的城市或地區，例如「福岡」'),
            people: z.number().int().min(1).max(10).optional().describe('總共幾個人'),
            reason: z.string().trim().min(1).max(300).describe('一兩句話說這趟怎麼安排，用台灣繁體中文'),
            days: z.array(oneDay).min(1).max(NEW_TRIP_MAX.days).describe('每一天，第一個是出發那天'),
            guides: z.array(z.strictObject({ name: guideName, ...guideFields })).max(NEW_TRIP_MAX.guides).optional(),
            checklist: z.array(z.strictObject(newItemFields)).max(NEW_TRIP_MAX.items).optional(),
            draft_id: z.string().regex(/^[a-f0-9]{32}$/).optional().describe('改上一份草稿時給，會換掉舊的；第一次不用給'),
        }),
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
}
