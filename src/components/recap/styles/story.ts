/** 兩種風格共用的「這張卡要寫什麼」：全部是行程裡真的有的內容，沒有就不寫，不自己編句子 */
import { clipChars, clipSentences } from '../../../utils/recapCards'
import { dayDate, mainPlace } from '../../../utils/recapScene'
import type { CardData } from '../recapCardDraw'
import { coverTitle } from '../recapCardDraw'

export { coverTitle }

const VISIT = new Set(['fun', 'food', 'shop'])

export interface DayStory {
    n: number
    /** 「1/4（一）」 */
    date: string
    /** 主要的一站 */
    place: string
    /** 這天去的地方，照時間 */
    places: string[]
    /** 日記的一句話，沒有就用 AI 寫的那句；都沒有是空字串 */
    quote: string
    photos: HTMLImageElement[]
}

export function dayStory(d: CardData, index: number): DayStory {
    const day = d.recap.days[index]
    const liked = new Set(d.recap.favorites.map(f => f.id))
    const visits = day.stops.filter(s => VISIT.has(s.category))
    const entry = (d.showOthers ? day.entries : day.entries.filter(e => e.uid === d.myUid)).find(e => e.text)
    const quote = clipSentences(entry?.text || d.text?.days[index] || '', 46)
    return {
        n: index + 1,
        date: dayDate(day),
        place: mentioned(visits.map(s => s.title), quote) || mainPlace(day, liked),
        places: [...new Set((visits.length ? visits : day.stops).map(s => s.title))],
        quote,
        photos: day.photos.map(p => d.images.get(p.url)).filter((x): x is HTMLImageElement => !!x),
    }
}

/** 日記裡最先提到的那一站：照片通常就是在講它（「一蘭拉麵 總本店」寫成「一蘭」也算） */
function mentioned(places: string[], quote: string): string {
    let best = '', at = Infinity
    for (const p of places) {
        const i = quote.indexOf(p.slice(0, 2))
        if (p.length > 1 && i >= 0 && i < at) { best = p; at = i }
    }
    return best
}

/** 封面要放的照片：選的那張在前面，其他天各挑一張，最多 3 張；選「地圖」就不放照片 */
export function coverPhotos(d: CardData): HTMLImageElement[] {
    if (d.cover === 'map') return []
    const urls = [d.cover || d.recap.cover || '', ...[0, 1].flatMap(i => d.recap.days.map(x => x.photos[i]?.url || ''))]
    const out = new Set<HTMLImageElement>()
    for (const u of urls) {
        const im = d.images.get(u)
        if (im) out.add(im)
    }
    return [...out].slice(0, 3)
}

export const people = (d: CardData) => (d.travelers.length > 1 ? clipChars(d.travelers.join('、'), 14) : d.travelers[0] || '')
