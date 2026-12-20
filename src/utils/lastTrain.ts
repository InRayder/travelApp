/**
 * 回住宿的末班車（Day.lastTrain）：整理、顯示。
 * 旅途提醒（shared/reminders.js）會在末班前 40 分鐘提醒。
 */
import type { Day, Event, LastTrain } from '../stores/types'

const HM = /^([01]?\d|2[0-3]):([0-5]\d)$/

/** 「9:05」→「09:05」；格式不對回傳空字串 */
export function normalizeHm(v: unknown): string {
    const m = HM.exec(String(v ?? '').trim())
    return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''
}

const text = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

/** 存檔前整理：沒有合法時間就不存 */
export function cleanLastTrain(lt?: Partial<LastTrain> | null): LastTrain | undefined {
    const time = normalizeHm(lt?.time)
    if (!time) return undefined
    const out: LastTrain = { time }
    const line = text(lt?.line, 40)
    const from = text(lt?.from, 40)
    const note = text(lt?.note, 120)
    if (line) out.line = line
    if (from) out.from = from
    if (note) out.note = note
    return out
}

/** 「23:41 地下鐵空港線（天神站）」 */
export function lastTrainText(lt: LastTrain): string {
    return `${lt.time}${lt.line ? ` ${lt.line}` : ''}${lt.from ? `（${lt.from}上車）` : ''}`
}

/** 查末班車的起點：這天最後一個有地點、不是住宿的站 */
export function lastStopOf(day: Day | null | undefined): Event | null {
    const list = (day?.events || []).filter(e => e.category !== 'stay' && (e.location || e.title))
    const sorted = [...list].sort((a, b) => (a.time || '').localeCompare(b.time || ''))
    return sorted[sorted.length - 1] || null
}
