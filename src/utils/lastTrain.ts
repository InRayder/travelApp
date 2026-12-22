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
    const source = safeUrl(lt?.source)
    if (source) out.source = source
    return out
}

/** 只收 https 網址 */
export function safeUrl(v: unknown): string {
    const raw = String(v ?? '').trim()
    if (!raw || raw.length > 500) return ''
    try {
        const u = new URL(raw)
        return u.protocol === 'https:' ? u.toString() : ''
    } catch {
        return ''
    }
}

export interface VerifyLink { label: string; url: string; icon: string }

/**
 * 人工查證用的連結：AI 給的時刻表來源、Google 地圖大眾運輸路線、Google 搜尋時刻表。
 * 地圖和搜尋是用起訖點組出來的，不靠 AI，所以一定點得開。
 */
export function verifyLinks(lt: Partial<LastTrain> | null | undefined, fromPlace: string, toPlace: string): VerifyLink[] {
    const out: VerifyLink[] = []
    const source = safeUrl(lt?.source)
    if (source) out.push({ label: `時刻表來源（${new URL(source).hostname.replace(/^www\./, '')}）`, url: source, icon: 'fa-solid fa-link' })
    if (fromPlace && toPlace) {
        out.push({
            label: 'Google 地圖路線',
            url: `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(fromPlace)}&destination=${encodeURIComponent(toPlace)}&travelmode=transit`,
            icon: 'fa-solid fa-map-location-dot',
        })
    }
    const q = [lt?.from, lt?.line].filter(Boolean).join(' ') || fromPlace
    if (q) out.push({ label: 'Google 搜尋時刻表', url: `https://www.google.com/search?q=${encodeURIComponent(`${q} 終電 時刻表`)}`, icon: 'fa-solid fa-magnifying-glass' })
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
