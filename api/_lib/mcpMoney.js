/**
 * 連接器的記帳、票券票價、會話句：只進不出。Claude 可以提，但看不到記過的花費、存過的票券和會話句。
 * 重複的由 App 比對（src/utils/moneyProposal.ts、phraseProposal.ts），所以這裡不回報「已經有了」。
 */
import { z } from 'zod'
import { SCOPES } from '../../shared/connector.js'
import { addDays } from '../../shared/reminders.js'
import { legText, outEvent } from '../../shared/takeout.js'
import { validStart } from './lineCore.js'
import { canSpend, MAX_AMOUNT } from './lineSpend.js'
import { forOldApp } from './mcpLists.js'
import { date } from './mcpStops.js'
import { clean, memberTrip, mustEdit, saveChanges, source, ToolError, tripIdArg } from './mcpTrip.js'

const waiting = (review_url, more = {}) => ({ status: 'waiting_for_user', review_url, ...more, message: '還沒有放進去。請把 review_url 給使用者，他打開看過、按「套用」才會有。' })
const currency = z.string().regex(/^[A-Z]{3}$/).describe('幣別代碼，例如 JPY')

function mustHaveCurrency(main, code) {
    if (!main.currencies?.[code]) throw new ToolError(`這趟沒有 ${code} 這個幣別。請使用者先到 App 的「設定 → 行程資訊」加上，再提一次。不要自己換算。`)
}

// ---- 記帳 ----
const expense = z.strictObject({
    title: z.string().trim().min(1).max(60).describe('店名或買了什麼。外文店名加上中文，例如「全家便利商店（ファミリーマート）」'),
    amount: z.number().positive().max(MAX_AMOUNT).describe('實際付的總金額，含稅、扣掉折扣'),
    currency,
    date: date.describe('付錢那天。看不到就問使用者，不要猜'),
    category: z.enum(['food', 'shop', 'transport', 'stay', 'fun', 'flight']).describe('food 吃喝、shop 買東西、transport 車票計程車、stay 住宿、fun 門票體驗、flight 機票'),
    paid_by: z.string().trim().min(1).max(40).optional().describe('使用者說是別人付的才給，寫旅伴在 App 裡的名字。沒給就由使用者在 App 選'),
    only_payer: z.boolean().optional().describe('true 是只算付錢的人自己的，不跟大家分。沒給就是全部的人平分'),
    tax_free: z.boolean().optional().describe('日本的收據上有「免税」「Tax Free」才是 true；「税込」「内税」「軽減税率」不算'),
})

function travelerIdOf(main, name) {
    const id = (main.travelers || []).find(t => String(main.travelerNames?.[t] ?? t).trim() === name)
    if (!id) throw new ToolError(`旅伴名單裡沒有「${name}」。不要給 paid_by，請使用者在 App 自己選。`)
    return id
}

async function proposeExpenses({ trip_id, reason, expenses }, ctx) {
    const { db, grant } = ctx, { main, trip } = await memberTrip(db, trip_id, grant.uid)
    if (main.archivedAt) throw new ToolError('這趟已經封存，不能記帳。要補記的話，請行程的擁有者先到 App 解除封存。')
    if (!canSpend(main, grant.uid)) throw new ToolError('使用者在這趟不能記帳，要請行程的擁有者打開他的記帳權限。')
    if (main.settlement) throw new ToolError('這趟已經結算，記帳鎖住了。要再記的話，請使用者先到 App 的記帳頁取消結算。')
    if (!validStart(trip.startDate) || !trip.days.length) throw new ToolError('這趟還沒有日期，不能記帳。')
    const last = addDays(trip.startDate, trip.days.length - 1), moved = []
    const changes = expenses.map(e => {
        mustHaveCurrency(main, e.currency)
        if (addDays(e.date, 0) !== e.date) throw new ToolError(`沒有 ${e.date} 這一天。`)
        // App 的帳只能記在行程裡的某一天：出發前的算第一天，回來後的算最後一天（跟 LINE 記帳一樣）
        const on = e.date < trip.startDate ? trip.startDate : e.date > last ? last : e.date
        if (on !== e.date) moved.push(e.title)
        const [, m, d] = on.split('-').map(Number)
        return {
            type: 'expense', ...forOldApp(e.title),
            set: clean({
                title: e.title, amount: e.amount, currency: e.currency, category: e.category, date: `${m}/${d}`,
                payer: e.paid_by && travelerIdOf(main, e.paid_by), onlyPayer: e.only_payer || undefined, taxFree: e.tax_free || undefined,
            }),
        }
    })
    return waiting(await saveChanges(ctx, { tripId: trip_id, title: trip.title, reason, changes }), moved.length ? { date_moved: moved, date_note: 'date_moved 列的日期不在行程裡，改記在最接近的那一天，請告訴使用者。' } : {})
}

// ---- 票券、票價 ----
const RIDES = ['public', 'express', 'ferry']
const legArgs = {
    stop_id: z.string().max(100).describe('get_trip 給的站，交通是「怎麼到這一站」'),
    leg: z.number().int().min(1).max(20).default(1).describe('那一站 transports 的第幾段，從 1 開始'),
}
const ticket = z.discriminatedUnion('type', [
    z.strictObject({
        type: z.literal('pass'),
        name: z.string().trim().min(1).max(60).describe('票券名稱，中文加原文'),
        price: z.number().positive().max(MAX_AMOUNT).describe('成人一張的現行售價'), currency,
        days: z.number().int().min(1).max(60).describe('可以用幾天，24 小時券寫 1'),
        flexible: z.boolean().optional().describe('任選幾天用、不用連續才是 true'),
        covers: z.string().trim().min(1).max(160).describe('能搭哪些業者、路線，也寫明不能搭的'),
        conditions: z.string().trim().max(160).optional().describe('購買資格、要不要先買或劃位'),
        source: source.describe('寫著票價的網頁，最好是官網的票券頁。要真的打開看過的，不要編造'),
        use_on: z.array(z.strictObject(legArgs)).max(40).optional().describe('使用者決定用這張票搭的交通段。只放確定能搭、而且在可用天數內的。只是先存起來就不用給'),
    }),
    z.strictObject({
        type: z.literal('fare'), ...legArgs,
        fare: z.number().positive().max(MAX_AMOUNT).describe('成人單程、一個人的票價，特急和新幹線要含特急費'), currency,
        source: source.describe('查到票價的網頁。要真的打開看過的；查不到就不要提'),
    }),
])

async function proposeTickets({ trip_id, reason, changes }, ctx) {
    const { db, grant } = ctx, { main, trip } = await memberTrip(db, trip_id, grant.uid)
    mustEdit(main, grant.uid)
    // 舊資料的站可能沒有 id，get_trip 用「#第幾天-第幾個」代替
    const stops = new Map(trip.days.flatMap((d, day) => d.events.map((e, n) => e && [e.id || `#${day + 1}-${n + 1}`, { e, day }]).filter(Boolean)))
    const legOf = ({ stop_id, leg }) => {
        const found = stops.get(stop_id)
        if (!found) throw new ToolError(`找不到 stop_id「${stop_id}」。先用 get_trip 看最新的行程。`)
        const { e, day } = found, all = Array.isArray(e.transports) ? e.transports : [], t = all.filter(Boolean)[leg - 1]
        if (!t) throw new ToolError(`「${e.title}」沒有第 ${leg} 段交通。要先用 propose_changes 補上怎麼到，使用者套用後再提。`)
        if (!RIDES.includes(t.type)) throw new ToolError(`「${e.title}」的第 ${leg} 段不是電車、公車、特急或船，不用給票價或票券。`)
        return { day, id: e.id || '', title: String(e.title || ''), time: String(e.time || ''), n: all.indexOf(t), leg: legText(outEvent({ transports: [t] }).transports[0]) }
    }
    const seen = new Set(), today = new Date(ctx.now).toISOString().slice(0, 10)
    const once = (key, name) => {
        if (seen.has(key)) throw new ToolError(`「${name}」出現兩次，請合成一項。`)
        seen.add(key)
    }
    const list = changes.map(c => {
        mustHaveCurrency(main, c.currency)
        if (c.type === 'fare') {
            const at = legOf(c)
            once(`fare ${at.day} ${c.stop_id} ${at.n}`, at.title)
            return { type: 'fare', ...forOldApp(at.title), at, set: { fare: c.fare, currency: c.currency, source: c.source } }
        }
        once(`pass ${c.name}`, c.name)
        const use = (c.use_on || []).map(x => {
            const at = legOf(x)
            once(`use ${at.day} ${x.stop_id} ${at.n}`, at.title)
            return at
        })
        const days = use.map(u => u.day), span = days.length ? c.flexible ? new Set(days).size : Math.max(...days) - Math.min(...days) + 1 : 0
        if (span > c.days) throw new ToolError(`「${c.name}」只能用 ${c.days} 天，use_on 卻用到 ${span} 天。`)
        return {
            type: 'pass', ...forOldApp(c.name), use,
            set: clean({ name: c.name, price: c.price, currency: c.currency, days: c.days, flexible: c.flexible || undefined, covers: c.covers, conditions: c.conditions || undefined, source: c.source, checkedAt: today }),
        }
    })
    return waiting(await saveChanges(ctx, { tripId: trip_id, title: trip.title, reason, changes: list }))
}

// ---- 會話句 ----
const phrase = z.strictObject({
    chinese: z.string().trim().min(1).max(120).describe('中文，使用者要說的意思'),
    local: z.string().trim().min(1).max(300).describe('當地語言的句子，自然、有禮貌，旅客真的會這樣說。按喇叭會唸出來，所以只放句子，不要加拼音或說明'),
})

async function proposePhrases({ trip_id, reason, lang, phrases }, ctx) {
    const { trip } = await memberTrip(ctx.db, trip_id, ctx.grant.uid)
    const names = phrases.map(p => p.chinese), twice = names.find((n, i) => names.indexOf(n) !== i)
    if (twice) throw new ToolError(`「${twice}」出現兩次，請留一句。`)
    return waiting(await saveChanges(ctx, { tripId: trip_id, title: trip.title, reason, changes: phrases.map(p => ({ type: 'phrase', ...forOldApp(p.chinese), set: { ...p, lang } })) }))
}

const reason = z.string().trim().min(1).max(300).describe('一兩句話告訴使用者這是什麼，用台灣繁體中文')
const proposes = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false }

export const MONEY_TOOLS = [
    {
        name: 'propose_expenses', scope: SCOPES.propose, run: proposeExpenses,
        config: {
            title: '提出記帳', annotations: proposes,
            description: '使用者傳收據、發票的照片，或說花了多少錢時，把每一筆列好送進 App 的記帳。一張收據一筆，不要把品項拆開，除非使用者要分開記。不會直接記，使用者在 App 看過、選好誰付的、按「套用」才會有。看不到以前記過的帳，可能重複的 App 會提醒他。金額看不清楚就先問，不要猜。',
            inputSchema: z.object({ trip_id: tripIdArg, reason, expenses: z.array(expense).min(1).max(30) }),
        },
    },
    {
        name: 'propose_tickets', scope: SCOPES.propose, run: proposeTickets,
        config: {
            title: '提出票券和票價', annotations: proposes,
            description: '使用者想知道買周遊券、一日券划不划算時，先用 get_trip 看每一站怎麼到，上網查票價和票券，算給他看。他決定後再用這個送進 App：fare 補一段交通的單買票價，pass 加一張票券。不會直接改，使用者在 App 看過、按「套用」才會有。看不到 App 裡原本存的票價和票券，同名的票券會換成新的內容。票價要查過才寫，並附 source。',
            inputSchema: z.object({ trip_id: tripIdArg, reason, changes: z.array(ticket).min(1).max(40) }),
        },
    },
    {
        name: 'propose_phrases', scope: SCOPES.propose, run: proposePhrases,
        config: {
            title: '提出會話句', annotations: proposes,
            description: '把旅途中用得到的當地語言句子放進 App 的「會話 → 我的對話」，點一下就會唸出來。照這趟的行程和使用者的需要來想（過敏、退稅、寄行李、訂位…），App 已經有「結帳」「廁所在哪」這類基本句子，不用再加。不會直接放，使用者在 App 看過、按「套用」才會有。看不到他自己存過的句子；中文一樣的會換成新的翻譯。',
            inputSchema: z.object({
                trip_id: tripIdArg, reason, lang: z.string().regex(/^[a-z]{2,3}$/).describe('語言代碼，例如 ja、ko、th。通常是這趟目的地的語言'),
                phrases: z.array(phrase).min(1).max(40),
            }),
        },
    },
]
