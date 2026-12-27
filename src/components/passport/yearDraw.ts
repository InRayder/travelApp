/** 年度回顧的圖卡：用「桌上拼貼」的零件畫，跟旅程回顧的圖卡同一種風格。1080×1350，畫面和分享用同一張 */
import { nearestCity } from '../../../shared/places.js'
import { STICKER_BOX, stickerBox } from '../../utils/badge'
import { drawOrder, regionOf, type Region } from '../../utils/collection'
import { CARD_SIZES, CARD_THEMES, clipChars } from '../../utils/recapCards'
import type { Outfit } from '../../utils/wardrobe'
import { decodeWorld, frameOf, visitedOf, type MapFrame, type Spot, type World } from '../../utils/yearMap'
import type { YearCard, YearRecap } from '../../utils/yearRecap'
import { loadStickerArt } from '../collect/stickerArt'
import { dollBox, dollSvg } from '../mascot/doll'
import { loadImage } from '../recap/recapCardDraw'
import { loadArtFonts } from '../recap/styles'
import { BLUE, clip, curl, INK, light, mat, PEN, penLine, print, rect, shape, squig, sticky, tape, torn } from '../recap/styles/collageParts'
import { at, box, fitLines, fitSize, HAND, measure, newCanvas, shadow, text, W, wrap, type Ctx, type Pt } from '../recap/styles/kit'

const H = CARD_SIZES.post.h
/** 地圖那張照片裡面的大小 */
const MAP_W = 908, MAP_H = 788
export const PEN_HAND = { f: HAND, c: INK }
/** 每一趟一個顏色，字是白的 */
export const TRIP_COLORS = ['#8C2F2A', '#2F5D8A', '#8A4F12', '#3E6B45', '#6A4C93', '#A03A66', '#2B6F73']

export interface YearArt {
    r: YearRecap
    photos: HTMLImageElement[]
    badges: { id: string; im: HTMLImageElement }[]
    doll: { im: HTMLImageElement; w: number; h: number } | null
    /** 世界地圖：去過的國家塗亮；沒有位置也不知道國家就是 null */
    globe: { world: World; ids: string[]; spots: Spot[]; frame: MapFrame } | null
    /** 去過台灣、日本、韓國時，再加上縣市和去過哪幾個 */
    maps: { id: string; map: Region[]; hit: Set<number> }[]
}

const svgImage = (svg: string) => loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)

/** 照片、貼紙、阿琵和字型先載好；載不到的就不放 */
export async function loadYearArt(r: YearRecap, on: Outfit): Promise<YearArt> {
    const doll = dollBox(on)
    const [photos, badges, im, globe] = await Promise.all([
        Promise.all(r.photos.map(u => loadImage(u))),
        r.stickers.length ? loadStickerArt().then(draw => Promise.all(r.stickers.slice(0, 12).map(async s => ({ id: s.id, im: await svgImage(draw(s)) })))).catch(() => []) : [],
        svgImage(dollSvg(on)),
        loadGlobe(r).catch(e => { console.warn('[year] 地圖載不到', e); return null }),
        loadArtFonts(CARD_THEMES.find(t => t.art === 'collage')!, [r, '年的旅行做好了到目前為止出門一趟每個月都在哪去了直線距離座城市國家今年最愛明年還想去收集張貼紙再見下一趟要去哪裡呢謝謝起出門的日子旅費花明天就發還有收護照裡','和誰出門一個人起國內旅伴計畫實際排進行程沒去成臨時多想清單等只算這台裝置上的這數字搭電車段飛平均最長寫日記帳筆類型圖鑑到現在就地點美食、…0123456789/']),
    ])
    const regions = globe?.ids.some(id => ['tw', 'jp', 'kr'].includes(id)) ? await import('../../data/regions').then(m => m.REGIONS).catch(() => ({})) as Record<string, Region[]> : {}
    const maps = Object.entries(regions).filter(([id]) => globe!.ids.includes(id)).map(([id, map]) => ({ id, map, hit: new Set(globe!.spots.map(p => regionOf(p.lat, p.lng, map)).filter((c): c is number => c != null)) }))
    return { r, photos: photos.filter(x => !!x), badges: badges.flatMap(b => (b.im ? [{ id: b.id, im: b.im }] : [])), doll: im && { im, w: doll[2], h: doll[3] }, globe, maps }
}

export async function loadGlobe(r: YearRecap, ratio = MAP_W / MAP_H): Promise<YearArt['globe']> {
    const world = decodeWorld((await import('../../data/worldMap.json')).default as Record<string, number[][]>), { ids, spots } = visitedOf(r.trips, world), frame = frameOf(world, ids, spots, ratio)
    return frame && { world, ids, spots, frame }
}

/** 圖鑑的貼紙本來就有白邊，只加影子；w 是寬 */
export function badge(c: Ctx, a: YearArt, id: string, x: number, y: number, rot: number, w: number) {
    const b = a.badges.find(q => q.id === id)
    if (!b) return
    const v = stickerBox(id), h = w * v[3] / v[2]
    at(c, x, y, rot, 1, () => { shadow(c, 'rgba(2,22,20,.42)', 9, 3, 6); c.drawImage(b.im, -w / 2, -h / 2, w, h) })
}
/** 阿琵站在桌上，高 h，(x, y) 是腳底中間；帽子再高也塞得進來 */
function apei(c: Ctx, a: YearArt, x: number, y: number, h: number, maxW = 620) {
    if (!a.doll) return
    const s = Math.min(h / a.doll.h, maxW / a.doll.w), w = a.doll.w * s, hh = a.doll.h * s
    c.save()
    shadow(c, 'rgba(2,22,20,.45)', 16, 4, 10)
    c.drawImage(a.doll.im, x - w / 2, y - hh, w, hh)
    c.restore()
}
/** 撕邊紙上置中寫一兩行 */
export function label(c: Ctx, x: number, y: number, rot: number, w: number, h: number, color: string, seed: number, lines: { t: string; s: number; c?: string }[]) {
    at(c, x, y, rot, 1, () => {
        torn(c, -w / 2, -h / 2, w, h, color, seed, 1)
        const sized = lines.map(l => ({ ...l, s: fitSize(c, l.t, w - 90, { s: l.s, f: HAND }) })), total = sized.reduce((n, l) => n + l.s * 1.28, 0)
        let top = -total / 2
        for (const l of sized) { text(c, l.t, 0, top + l.s, { f: HAND, c: l.c || INK, s: l.s, al: 'center' }); top += l.s * 1.28 }
    })
}
export const cityBadges = (a: YearArt) => a.badges.filter(b => b.id.startsWith('city:') || b.id.startsWith('region:')).map(b => b.id)

export const yearTitle = (r: YearRecap) => (r.early ? `${r.year} 年到目前的旅行` : `${r.year} 年的旅行`)

function cover(c: Ctx, a: YearArt) {
    const { r, photos: ph } = a
    if (ph.length > 1) {
        at(c, 318, 330, -0.11, 1, () => print(c, ph[0], 470, 400, 1))
        at(c, 770, 370, 0.09, 1, () => print(c, ph[1], 440, 420, 1))
        tape(c, 170, 118, -0.5, 230, '#EDA9BA', 'leaf', '#FFF1F3')
        tape(c, 950, 160, 0.5, 210, '#F0C24B', 'stripe', '#FFF3C9')
    } else if (ph.length) {
        at(c, 540, 400, -0.03, 1, () => print(c, ph[0], 820, 560, 1))
        tape(c, 150, 130, -0.5, 230, '#EDA9BA', 'leaf', '#FFF1F3')
    } else {
        // 沒有照片：貼滿今年的貼紙
        const spots: Pt[] = [[220, 230], [540, 190], [860, 240], [180, 520], [900, 530]]
        a.badges.slice(0, 5).forEach((b, i) => badge(c, a, b.id, spots[i][0], spots[i][1], (i % 2 ? 1 : -1) * 0.12, 250))
    }
    apei(c, a, 540, 960, 540)
    label(c, 540, 1090, -0.012, 940, 300, '#fff', 3, [{ t: yearTitle(r), s: 112 }, { t: `出門 ${r.totals.trips} 趟，一共 ${r.totals.days} 天`, s: 66 }])
    const first = cityBadges(a)[0]
    if (first && ph.length) badge(c, a, first, 925, 890, 0.13, 210)
}

function months(c: Ctx, a: YearArt) {
    const { r } = a
    at(c, 540, 420, 0, 1, () => {
        torn(c, -480, -345, 960, 690, '#fff', 5, 1)
        text(c, '每個月都在哪', -430, -235, { ...PEN_HAND, s: 78 })
        r.months.forEach((m, i) => {
            const x = -432 + (i % 6) * 146, y = -185 + Math.floor(i / 6) * 244
            c.fillStyle = m.days ? TRIP_COLORS[m.trip % TRIP_COLORS.length] : '#EFEAD8'
            box(c, x, y, 134, 226, 16)
            c.fill()
            const col = m.days ? '#fff' : '#6B665D'
            text(c, `${i + 1} 月`, x + 67, y + 58, { f: HAND, s: 42, c: col, al: 'center' })
            if (!m.days) return
            const p = clipChars(m.place, 6)
            text(c, p, x + 67, y + 128, { f: HAND, s: fitSize(c, p, 118, { s: 48, f: HAND }), c: col, al: 'center' })
            text(c, `${m.days} 天`, x + 67, y + 190, { f: HAND, s: 42, c: col, al: 'center' })
        })
    })
    const note = (x: number, rot: number, col: string, head: string, n: string, unit: string, pen: string) => at(c, x, 1045, rot, 1, () => {
        sticky(c, 460, 440, col, 1)
        text(c, head, -190, -128, { ...PEN_HAND, s: 58 })
        text(c, n, 0, 72, { f: HAND, c: pen, s: fitSize(c, n, 400, { s: 210, f: HAND }), al: 'center' })
        text(c, unit, 195, 172, { ...PEN_HAND, s: 52, al: 'right' })
    })
    if (r.totals.km) {
        note(290, -0.05, '#F6D568', '去了', String(r.totals.spots), '個地方', PEN)
        note(790, 0.035, '#F3B6C2', '一路走了', r.totals.km.toLocaleString(), '公里（直線）', '#8E2747')
    } else note(540, -0.03, '#F6D568', '去了', String(r.totals.spots), '個地方', PEN)
    const extra = a.badges.find(b => !cityBadges(a).includes(b.id))
    if (extra) badge(c, a, extra.id, 545, 1265, -0.1, 170)
}

const LAND = '#F2EFDC', VISITED = '#F0A183', STAYED = '#D9553F'
/** 地圖畫多大；only 是影片用的：'land' 全部畫成淡色，國碼就只畫那一國塗亮的樣子，疊在上面 */
interface MapPaint { w?: number; h?: number; only?: string }
/** 周邊國家用淡色，去過的國家塗亮；台灣、日本、韓國去過的縣市再深一點 */
export function paintMap(c: Ctx, g: NonNullable<YearArt['globe']>, maps: YearArt['maps'], { w = MAP_W, h = MAP_H, only }: MapPaint = {}): (lat: number, lng: number) => Pt {
    const { frame: f } = g, base = !only || only === 'land', lit = (id: string) => (only ? id === only : true)
    const X = (lng: number) => (lng - f.lng) / f.w * w, Y = (lat: number) => (f.lat - lat) / f.h * h
    /** 經度轉到畫面這一圈 */
    const turn = (lng: number) => lng + Math.round((f.lng - lng) / 360) * 360
    const draw = (rings: number[][], fill: string, stroke: string, line: number) => {
        c.beginPath()
        for (const p of rings) for (const by of [-360, 0, 360]) {
            let x0 = Infinity, x1 = -Infinity
            for (let i = 0; i < p.length; i += 2) { const x = X(p[i] + by); x0 = Math.min(x0, x); x1 = Math.max(x1, x) }
            if (x1 < -w / 2 || x0 > w / 2) continue
            for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](X(p[i] + by), Y(p[i + 1]))
            c.closePath()
        }
        c.fillStyle = fill
        c.fill()
        c.strokeStyle = stroke
        c.lineWidth = line
        c.stroke()
    }
    c.save()
    c.beginPath()
    c.rect(-w / 2, -h / 2, w, h)
    c.clip()
    if (base) { c.fillStyle = '#B9D7DD'; c.fillRect(-w / 2, -h / 2, w, h) }
    c.lineJoin = 'round'
    // 有縣市地圖的，那一國改用縣市畫，海岸線才對得起來
    const fine = new Set(maps.map(m => m.id)), rest = Object.keys(g.world).filter(id => !fine.has(id))
    if (base) for (const id of rest) if (only || !g.ids.includes(id)) draw(g.world[id], LAND, '#B9BFA6', 2)
    if (only === 'land') for (const { map } of maps) for (const q of drawOrder(map)) draw(q.p, LAND, LAND, 1.5)
    for (const id of rest) if (g.ids.includes(id) && lit(id)) draw(g.world[id], VISITED, '#FFF6EA', 3)
    for (const { id, map, hit } of maps) if (lit(id)) for (const q of drawOrder(map)) draw(q.p, hit.has(q.c) ? STAYED : VISITED, '#FBD3BF', f.h > 14 ? 1 : 2)
    c.restore()
    return (lat, lng) => [X(turn(lng)), Y(lat)]
}

/** 地圖四周可以貼貼紙的位置 */
const SLOTS: Pt[] = [[-355, -285], [355, -285], [-355, 290], [355, 290], [0, -290], [0, 300], [375, 0], [-375, 0]]
/** 每座城市的貼紙貼在離它最近的空位，畫一條線連回去，才不會蓋住地圖 */
export function placePins(a: YearArt, xy: (lat: number, lng: number) => Pt, w = MAP_W, h = MAP_H): { id: string; from: Pt; to: Pt }[] {
    const where = new Map<string, Pt>()
    for (const p of a.globe?.spots || []) { const n = nearestCity(p); if (n && !where.has(`city:${n.country}:${n.name}`)) where.set(`city:${n.country}:${n.name}`, xy(p.lat, p.lng)) }
    const free = SLOTS.map(([x, y]): Pt => [x * w / MAP_W, y * h / MAP_H]), put: { id: string; from: Pt; to: Pt }[] = []
    for (const id of cityBadges(a).slice(0, 6)) {
        const from = where.get(id)
        if (!from) continue
        const far = (s: Pt) => { const d = Math.hypot(s[0] - from[0], s[1] - from[1]); return d < 150 ? 900 + d : d }
        free.sort((x, y) => far(x) - far(y))
        put.push({ id, from, to: free.shift()! })
    }
    return put
}
function pinCities(c: Ctx, a: YearArt, xy: (lat: number, lng: number) => Pt) {
    const put = placePins(a, xy)
    c.save()
    c.strokeStyle = PEN
    c.lineWidth = 5
    c.setLineDash([14, 11])
    for (const { from, to } of put) { c.beginPath(); c.moveTo(...from); c.quadraticCurveTo((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 36, ...to); c.stroke() }
    c.setLineDash([])
    for (const { from } of put) { c.beginPath(); c.arc(...from, 11, 0, 7); c.fillStyle = PEN; c.fill(); c.strokeStyle = '#fff'; c.stroke() }
    c.restore()
    put.forEach(({ id, to }, i) => badge(c, a, id, to[0], to[1], [-0.09, 0.08, 0.06, -0.07][i % 4], 172))
}

function map(c: Ctx, a: YearArt) {
    const { r } = a, count = [r.countries.length ? `${r.countries.length} 個國家` : '', r.cities.length ? `${r.cities.length} 座城市` : ''].filter(Boolean).join('，')
    const names = clipChars((r.cities.length ? r.cities : r.countries).join('、'), 26)
    if (a.globe) {
        const g = a.globe
        at(c, 540, 510, 0.012, 1, () => {
            curl(c, -480, -420, 960, 840)
            shape(c, rect(c, -480, -420, 960, 840), [-480, -420, 960, 840], '#FCFCFA', 1, { fa: 0.35 })
            pinCities(c, a, paintMap(c, g, a.maps))
        })
        tape(c, 540, 88, -0.04, 300, '#8CC5D6', 'dot', '#F2FCFF')
    } else {
        // 不知道去了哪一國、也沒有位置：把城市寫在筆記紙上
        at(c, 540, 510, -0.014, 1, () => {
            curl(c, -440, -420, 880, 840)
            shape(c, rect(c, -440, -420, 880, 840), [-440, -420, 880, 840], '#FCFAF3', 1, { fa: 0.35 })
            text(c, '去過的城市', -370, -300, { s: 84, f: HAND, c: PEN })
            const list = (r.cities.length ? r.cities : r.countries).slice(0, 12), two = list.length > 6
            list.forEach((n, i) => {
                const x = two && i > 5 ? 30 : -370, s = clipChars(n, 10)
                text(c, s, x, -170 + (i % 6) * 102, { ...PEN_HAND, s: fitSize(c, s, two ? 350 : 740, { s: 62, f: HAND }) })
            })
        })
        clip(c, 860, 90, 0.05)
    }
    if (!a.globe) cityBadges(a).slice(0, 2).forEach((id, i) => badge(c, a, id, i ? 230 : 850, 850, i ? -0.1 : 0.1, 205))
    label(c, 540, 1140, -0.014, 820, 230, '#fff', 8, [{ t: count, s: 78 }, { t: names, s: 48, c: '#4B5A63' }])
}

/** 只翻得到幾趟的行程時，在最下面註明 */
function partly(c: Ctx, r: YearRecap, y = 1300) {
    if (r.known < r.trips.length) text(c, `只算這台裝置上有的 ${r.known} 趟`, 540, y, { f: HAND, s: 40, c: '#fff', al: 'center' })
}
/** 一個人的小圖示，(x, y) 是腳底中間 */
export function person(c: Ctx, x: number, y: number, h: number, col: string) {
    c.fillStyle = col
    c.beginPath()
    c.arc(x, y - h * .74, h * .22, 0, Math.PI * 2)
    c.fill()
    box(c, x - h * .33, y - h * .46, h * .66, h * .46, [h * .3, h * .3, 4, 4])
    c.fill()
}

function people(c: Ctx, a: YearArt) {
    const { r } = a, p = r.people!, out = p.abroad > 0, n = out ? p.abroadMates : p.mates
    at(c, 540, 300, -0.014, 1, () => {
        torn(c, -470, -230, 940, 460, '#fff', 11, 1)
        const when = r.live ? '今年' : `${r.year} 年`
        text(c, n ? `${when}一起${out ? '出國' : '出門'}的有` : when, -410, -130, { ...PEN_HAND, s: 62 })
        if (n) {
            const w = measure(c, String(n), { f: HAND, s: 250 })
            text(c, n, -410, 130, { f: HAND, s: 250, c: PEN })
            text(c, '個人', -390 + w, 130, { ...PEN_HAND, s: 84 })
        } else text(c, out ? '一個人出國' : '一個人出門', -410, 80, { f: HAND, s: 130, c: PEN })
        text(c, out ? `出國 ${p.abroad} 趟，在國外 ${p.abroadDays} 天` : `一共 ${r.totals.trips} 趟，${r.totals.days} 天`, -410, 200, { ...PEN_HAND, s: 50 })
    })
    const rows = p.trips.slice(-6), h = 150 + rows.length * 92
    at(c, 540, 580 + h / 2, 0.008, 1, () => {
        const w = 940, top = -h / 2
        curl(c, -w / 2, top, w, h)
        shape(c, rect(c, -w / 2, top, w, h), [-w / 2, top, w, h], '#FCFAF3', 1, { fa: 0.35 })
        text(c, '每一趟有幾個旅伴', -410, top + 82, { f: HAND, c: BLUE, s: 56 })
        rows.forEach((t, i) => {
            const y = top + 172 + i * 92, name = clipChars(t.place, 7)
            text(c, `${t.month} 月`, -410, y, { ...PEN_HAND, s: 42, c: '#4B5A63' })
            text(c, name, -285, y, { ...PEN_HAND, s: fitSize(c, name, 205, { s: 50, f: HAND }) })
            const shown = Math.min(t.mates, 7)
            for (let k = 0; k < shown; k++) person(c, -40 + k * 48, y + 8, 60, '#2F5D8A')
            text(c, t.mates ? `${t.mates} 人` : '自己一個人', t.mates ? 415 : -62, y, { ...PEN_HAND, s: 46, al: t.mates ? 'right' : 'left', c: t.mates ? INK : '#4B5A63' })
        })
    })
    tape(c, 540, 574, 0.03, 260, '#F0C24B', 'grid', '#FFF7DA')
    if (rows.length < 5) apei(c, a, 760, 1270, 1270 - 600 - h, 520)
    partly(c, r)
}

function plan(c: Ctx, a: YearArt) {
    const { r } = a, p = r.plan!, gone = p.skipped.length
    at(c, 540, 390, 0.006, 1, () => {
        torn(c, -480, -310, 960, 620, '#fff', 12, 1)
        text(c, `排了 ${p.planned} 個地方`, -420, -190, { ...PEN_HAND, s: 84 })
        const w = 840, cut = gone ? Math.max(24, w * gone / p.planned) : 0
        c.fillStyle = '#2F5D8A'
        box(c, -420, -130, w - cut - (gone ? 5 : 0), 74, gone ? [10, 0, 0, 10] : 10)
        c.fill()
        if (gone) { c.fillStyle = '#D9553F'; box(c, 420 - cut, -130, cut, 74, [0, 10, 10, 0]); c.fill() }
        const key = (x: number, col: string, label: string, n: number) => {
            c.fillStyle = col
            box(c, x, -4, 34, 34, 6)
            c.fill()
            text(c, label, x + 50, 28, { ...PEN_HAND, s: 48 })
            text(c, n, x, 190, { f: HAND, s: 170, c: INK })
        }
        key(-420, '#2F5D8A', '去了', p.went)
        key(-60, '#D9553F', '沒去成', gone)
        if (p.extra) text(c, `另外臨時多去了 ${p.extra} 個地方`, -420, 262, { ...PEN_HAND, s: 46, c: '#4B5A63' })
    })
    tape(c, 540, 82, -0.03, 260, '#EDA9BA', 'leaf', '#FFF1F3')
    const tall = 480, y = 1000
    if (gone) at(c, 300, y, -0.035, 1, () => {
        sticky(c, 500, tall, '#F6D568', 1)
        text(c, '下次補上', -210, -150, { ...PEN_HAND, s: 58, c: PEN })
        p.skipped.slice(0, gone > 4 ? 3 : 4).forEach((n, i) => { const s = clipChars(n, 10); text(c, s, -210, -72 + i * 72, { ...PEN_HAND, s: fitSize(c, s, 420, { s: 50, f: HAND }) }) })
        if (gone > 4) text(c, `還有 ${gone - 3} 個`, -210, 144, { ...PEN_HAND, s: 46, c: '#5C5540' })
    })
    else apei(c, a, 300, 1255, 480, 480)
    const side: [number, string, string][] = [[p.wishes, '個想去的', '還沒排進行程'], [p.upcoming, '趟排好了', '等著出發']]
    side.filter(s => s[0]).forEach(([n, unit, note], i, l) => at(c, 790, l.length > 1 ? 870 + i * 265 : y, i ? -0.03 : 0.03, 1, () => {
        sticky(c, 450, 240, i ? '#BFD9A8' : '#A9D3E0', 1)
        const nw = measure(c, String(n), { f: HAND, s: 110 })
        text(c, n, -190, 24, { f: HAND, s: 110, c: INK })
        text(c, unit, -172 + nw, 24, { ...PEN_HAND, s: fitSize(c, unit, 372 - nw, { s: 52, f: HAND }) })
        text(c, note, -190, 90, { ...PEN_HAND, s: 46 })
    }))
    if (gone && !side.some(s => s[0])) apei(c, a, 800, 1255, 480, 420)
    partly(c, r)
}

function nums(c: Ctx, a: YearArt) {
    const { r } = a, colors = ['#F6D568', '#A9D3E0', '#F3B6C2', '#BFD9A8', '#F6D568', '#A9D3E0'], n = r.nums.length, rows = Math.ceil(n / 2), step = rows > 2 ? 345 : 440
    label(c, 540, 150, -0.008, 900, 170, '#fff', 14, [{ t: r.live ? '今年的數字' : `${r.year} 年的數字`, s: 84 }])
    r.nums.forEach((x, i) => {
        const wide = i === n - 1 && n % 2 === 1
        at(c, wide ? 540 : i % 2 ? 790 : 290, 440 + Math.floor(i / 2) * step, [-0.03, 0.025, 0.02, -0.03, -0.015, 0.03][i], 1, () => {
            sticky(c, 460, 310, colors[i], 1)
            const t = x.n.toLocaleString(), uw = measure(c, x.unit, { f: HAND, s: 50 })
            text(c, x.label, -190, -75, { ...PEN_HAND, s: 52 })
            const s = fitSize(c, t, 365 - uw, { s: 160, f: HAND }), w = measure(c, t, { f: HAND, s })
            text(c, t, -190, 85, { f: HAND, s, c: INK })
            text(c, x.unit, -176 + w, 85, { ...PEN_HAND, s: 50 })
        })
    })
}

function collect(c: Ctx, a: YearArt) {
    const { r } = a, prog = r.progress, top = r.tops[0].n, h1 = 190 + r.tops.length * 96, y1 = 60 + h1 / 2
    at(c, 540, y1, -0.008, 1, () => {
        torn(c, -480, -h1 / 2, 960, h1, '#fff', 15, 1)
        text(c, r.live ? '今年去最多的' : `${r.year} 年去最多的`, -420, -h1 / 2 + 108, { ...PEN_HAND, s: 76 })
        r.tops.forEach((t, i) => {
            const y = -h1 / 2 + 200 + i * 96
            text(c, t.name, -420, y, { ...PEN_HAND, s: fitSize(c, t.name, 210, { s: 52, f: HAND }) })
            c.fillStyle = '#2F5D8A'
            box(c, -190, y - 45, Math.max(16, 480 * t.n / top), 56, [0, 10, 10, 0])
            c.fill()
            text(c, `${t.n} 個`, -190 + Math.max(16, 480 * t.n / top) + 18, y, { ...PEN_HAND, s: 48 })
        })
    })
    if (!prog.length) { apei(c, a, 540, 1290, Math.min(560, 1200 - y1 - h1 / 2)); return }
    const h = 150 + prog.length * 104, y = Math.max(60 + h1 + 60 + h / 2, 1290 - h / 2)
    at(c, 540, y, 0.01, 1, () => {
        const w = 940, t0 = -h / 2
        curl(c, -w / 2, t0, w, h)
        shape(c, rect(c, -w / 2, t0, w, h), [-w / 2, t0, w, h], '#FCFAF3', 1, { fa: 0.35 })
        text(c, '圖鑑到現在', -410, t0 + 90, { f: HAND, c: BLUE, s: 64 })
        prog.forEach((p, i) => {
            const yy = t0 + 180 + i * 104
            text(c, p.label, -410, yy, { ...PEN_HAND, s: 50 })
            c.fillStyle = '#E4DEC9'
            box(c, -270, yy - 38, 450, 40, 20)
            c.fill()
            if (p.have) { c.fillStyle = '#3E6B45'; box(c, -270, yy - 38, Math.max(40, 450 * p.have / p.all), 40, 20); c.fill() }
            text(c, `${p.have} / ${p.all}`, 415, yy, { ...PEN_HAND, s: 50, al: 'right' })
        })
    })
}

function best(c: Ctx, a: YearArt) {
    const { r, photos: ph } = a, im = ph[2] || ph[0], hasWish = r.wishes.length > 0
    if (r.liked.length) at(c, 530, 455, -0.012, 1, () => {
        const w = 880, h = 790
        curl(c, -w / 2, -h / 2, w, h)
        shape(c, rect(c, -w / 2, -h / 2, w, h), [-w / 2, -h / 2, w, h], '#FCFAF3', 1, { fa: 0.35 })
        text(c, r.live ? '今年最愛' : `${r.year} 年最愛`, -370, -255, { s: 92, f: HAND, c: BLUE })
        r.liked.forEach((l, i) => {
            const y = -120 + i * 200
            text(c, i + 1, -330, y + 52, { s: 100, f: HAND, c: PEN, al: 'center' })
            const n = clipChars(l.name, 16)
            text(c, n, -260, y + 16, { ...PEN_HAND, s: fitSize(c, n, 640, { s: 68, f: HAND }) })
            text(c, wrap(c, l.note, 640, { s: 44, f: HAND }, 1)[0], -260, y + 80, { s: 44, f: HAND, c: '#4D6B94' })
            if (i < r.liked.length - 1) penLine(c, 1, squig(-370, y + 118, 740), '#D3DCE2', 3)
        })
    })
    if (r.liked.length) tape(c, 540, 66, 0.03, 300, '#F0C24B', 'grid', '#FFF7DA')
    const y = r.liked.length ? 1075 : 640
    if (im) at(c, hasWish ? 790 : 540, y + 10, 0.07, 1, () => print(c, im, 420, 330, 1))
    if (hasWish) at(c, im ? 330 : 540, y + 20, -0.04, 1, () => {
        const w = im ? 540 : 760
        sticky(c, w, 420, '#A9D3E0', 1)
        text(c, r.live ? '明年還想去' : '還想去', -w / 2 + 44, -118, { ...PEN_HAND, s: 58, c: PEN })
        const f = fitLines(c, r.wishes.map(n => clipChars(n, 12)).join('、'), w - 88, [58, 50, 44, 38], 4, { f: HAND })
        f.lines.forEach((l, i) => text(c, l, -w / 2 + 44, -34 + i * f.s * 1.32, { ...PEN_HAND, s: f.s }))
    })
    else if (!im) apei(c, a, 540, 1310, 420)
}

function stickers(c: Ctx, a: YearArt) {
    const n = a.badges.length, rows = Math.ceil(n / 3) || 1, w = rows > 3 ? 232 : rows > 2 ? 270 : 310
    label(c, 540, 170, 0.008, 900, 190, '#fff', 4, [{ t: `${a.r.live ? '今年' : `${a.r.year} 年`}收集了 ${a.r.stickerCount} 張貼紙`, s: 80 }])
    const step = Math.min(350, 1010 / rows), y0 = 290 + (1010 - step * rows) / 2 + step / 2
    a.badges.forEach((b, i) => {
        const row = Math.floor(i / 3), inRow = Math.min(3, n - row * 3), x = 540 + (i % 3 - (inRow - 1) / 2) * 320
        // 城市貼紙是方的，看起來比較大，縮一點
        badge(c, a, b.id, x, y0 + row * step + (i % 2 ? 10 : -10), [-0.1, 0.06, -0.05, 0.09][i % 4], stickerBox(b.id) === STICKER_BOX.city ? w * 0.94 : w)
    })
}

function end(c: Ctx, a: YearArt, money: boolean) {
    const { r } = a, cities = cityBadges(a), pay = money && r.spendTwd > 0
    apei(c, a, 540, 780, 620, 760)
    if (cities[1] || cities[0]) badge(c, a, cities[1] || cities[0], 170, 230, -0.15, 220)
    const other = a.badges.find(b => !cities.includes(b.id)) || a.badges[2]
    if (other) badge(c, a, other.id, 905, 250, 0.14, 220)
    const n = r.next, lines = n
        ? [{ t: n.daysLeft === 1 ? '明天就出發' : `再 ${n.daysLeft} 天出發`, s: 118 }, { t: clipChars(n.title, 18), s: 62 }]
        : r.live ? [{ t: '下一趟，去哪裡呢？', s: 100 }, { t: `${r.year} 年，謝謝一起出門的日子`, s: 54 }] : [{ t: `謝謝 ${r.year} 年`, s: 112 }, { t: '每一趟都收在護照裡', s: 60 }]
    label(c, 540, pay ? 945 : 1010, 0.014, 940, 320, '#fff', 6, lines)
    if (pay) at(c, 540, 1205, -0.03, 1, () => {
        sticky(c, 680, 170, '#F6D568', 1)
        const t = `每人旅費 NT$${r.spendTwd.toLocaleString()}`
        text(c, t, 0, 22, { ...PEN_HAND, s: fitSize(c, t, 600, { s: 62, f: HAND }), al: 'center' })
    })
}

/** 護照最上面那張入口 1080×760 */
export function drawYearTeaser(a: YearArt): HTMLCanvasElement {
    const h = 760, { r } = a, [el, c] = newCanvas(W, h)
    mat(c, 0, h)
    if (a.photos[0]) {
        at(c, 300, 270, -0.09, 1, () => print(c, a.photos[0], 440, 350, 1))
        tape(c, 120, 90, -0.5, 200, '#EDA9BA', 'leaf', '#FFF1F3')
    } else a.badges.slice(0, 3).forEach((b, i) => badge(c, a, b.id, [170, 400, 270][i], [180, 220, 420][i], [-0.12, 0.08, 0.05][i], 220))
    apei(c, a, 770, 530, 480, 520)
    label(c, 540, 610, -0.01, 980, 250, '#fff', 3, [{ t: r.early ? yearTitle(r) : `${yearTitle(r)}做好了`, s: 86 }, { t: `${teaserLine(r)}，點開看`, s: 50 }])
    light(c, h)
    return el
}
export const teaserLine = (r: YearRecap) => [`${r.totals.trips} 趟`, `${r.totals.days} 天`, r.cities.length ? `${r.cities.length} 座城市` : `${r.countries.length} 個國家`].join('、')

export function drawYearCard(a: YearArt, kind: YearCard, scale = 1, money = false): HTMLCanvasElement {
    const [el, c] = newCanvas(Math.round(W * scale), Math.round(H * scale))
    c.scale(scale, scale)
    mat(c, 0, H)
    ;({ cover, months, map, people, plan, nums, best, stickers, collect, end: (q: Ctx, x: YearArt) => end(q, x, money) })[kind](c, a)
    light(c, H)
    return el
}
