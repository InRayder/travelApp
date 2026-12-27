/** 年度回顧的圖卡：用「桌上拼貼」的零件畫，跟旅程回顧的圖卡同一種風格。1080×1350，畫面和分享用同一張 */
import { nearestCity } from '../../../shared/places.js'
import { STICKER_BOX, stickerBox } from '../../utils/badge'
import { drawOrder, regionOf, type Region } from '../../utils/collection'
import { CARD_SIZES, CARD_THEMES, clipChars } from '../../utils/recapCards'
import type { Outfit } from '../../utils/wardrobe'
import type { YearCard, YearRecap } from '../../utils/yearRecap'
import { loadStickerArt } from '../collect/stickerArt'
import { dollBox, dollSvg } from '../mascot/doll'
import { loadImage } from '../recap/recapCardDraw'
import { loadArtFonts } from '../recap/styles'
import { BLUE, clip, curl, INK, light, mat, PEN, penLine, print, rect, shape, squig, sticky, tape, torn } from '../recap/styles/collageParts'
import { at, box, fitLines, fitSize, HAND, newCanvas, shadow, text, W, wrap, type Ctx, type Pt } from '../recap/styles/kit'

const H = CARD_SIZES.post.h
const PEN_HAND = { f: HAND, c: INK }
/** 每一趟一個顏色，字是白的 */
const TRIP_COLORS = ['#8C2F2A', '#2F5D8A', '#8A4F12', '#3E6B45', '#6A4C93', '#A03A66', '#2B6F73']

export interface YearArt {
    r: YearRecap
    photos: HTMLImageElement[]
    badges: { id: string; im: HTMLImageElement }[]
    doll: { im: HTMLImageElement; w: number; h: number } | null
    /** 台灣、日本、韓國的地圖和去過的縣市；都沒去過是空的 */
    maps: { map: Region[]; hit: Set<number> }[]
}

const svgImage = (svg: string) => loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)

/** 照片、貼紙、阿琵和字型先載好；載不到的就不放 */
export async function loadYearArt(r: YearRecap, on: Outfit): Promise<YearArt> {
    const inAsia = r.trips.some(t => t.entry.path.some(p => p.lat > 21 && p.lat < 46 && p.lng > 117 && p.lng < 147))
    const doll = dollBox(on)
    const [photos, badges, im, regions] = await Promise.all([
        Promise.all(r.photos.map(u => loadImage(u))),
        r.stickers.length ? loadStickerArt().then(draw => Promise.all(r.stickers.slice(0, 12).map(async s => ({ id: s.id, im: await svgImage(draw(s)) })))).catch(() => []) : [],
        svgImage(dollSvg(on)),
        inAsia ? import('../../data/regions').then(m => Object.values(m.REGIONS)).catch(() => []) : [],
        loadArtFonts(CARD_THEMES.find(t => t.art === 'collage')!, [r, '年的旅行做好了到目前為止出門一趟每個月都在哪去了直線距離座城市國家今年最愛明年還想去收集張貼紙再見下一趟要去哪裡呢謝謝起出門的日子旅費花明天就發還有收護照裡']),
    ])
    const maps = regions.map(map => ({ map, hit: new Set(r.trips.flatMap(t => t.entry.path).map(p => regionOf(p.lat, p.lng, map)).filter((c): c is number => c != null)) }))
    return { r, photos: photos.filter(x => !!x), badges: badges.flatMap(b => (b.im ? [{ id: b.id, im: b.im }] : [])), doll: im && { im, w: doll[2], h: doll[3] }, maps: maps.some(m => m.hit.size) ? maps : [] }
}

/** 圖鑑的貼紙本來就有白邊，只加影子；w 是寬 */
function badge(c: Ctx, a: YearArt, id: string, x: number, y: number, rot: number, w: number) {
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
function label(c: Ctx, x: number, y: number, rot: number, w: number, h: number, color: string, seed: number, lines: { t: string; s: number; c?: string }[]) {
    at(c, x, y, rot, 1, () => {
        torn(c, -w / 2, -h / 2, w, h, color, seed, 1)
        const sized = lines.map(l => ({ ...l, s: fitSize(c, l.t, w - 90, { s: l.s, f: HAND }) })), total = sized.reduce((n, l) => n + l.s * 1.28, 0)
        let top = -total / 2
        for (const l of sized) { text(c, l.t, 0, top + l.s, { f: HAND, c: l.c || INK, s: l.s, al: 'center' }); top += l.s * 1.28 }
    })
}
const cityBadges = (a: YearArt) => a.badges.filter(b => b.id.startsWith('city:') || b.id.startsWith('region:')).map(b => b.id)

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

/** 去過的縣市塗成紅色，畫面剛好框住它們 */
function paintMap(c: Ctx, a: YearArt, w: number, h: number): (lat: number, lng: number) => Pt {
    const k = 0.82, pts = a.maps.flatMap(m => m.map.filter(f => m.hit.has(f.c)).flatMap(f => f.p))
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    // 太小的離島不拿來決定範圍
    for (const p of pts) if (p.length > 16) for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]) }
    const span = Math.max((x1 - x0) * k / w, (y1 - y0) / h, 3.2 / h) * 1.6, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    const X = (lng: number) => (lng - cx) * k / span, Y = (lat: number) => (cy - lat) / span
    c.save()
    c.beginPath()
    c.rect(-w / 2, -h / 2, w, h)
    c.clip()
    c.fillStyle = '#B9D7DD'
    c.fillRect(-w / 2, -h / 2, w, h)
    c.lineJoin = 'round'
    for (const { map, hit } of a.maps) for (const f of drawOrder(map)) {
        c.beginPath()
        for (const p of f.p) { for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](X(p[i]), Y(p[i + 1])); c.closePath() }
        c.fillStyle = hit.has(f.c) ? '#D9553F' : '#F2EFDC'
        c.fill()
        c.strokeStyle = '#9DB6A8'
        c.lineWidth = 2
        c.stroke()
    }
    c.restore()
    return (lat, lng) => [X(lng), Y(lat)]
}

/** 地圖四周可以貼貼紙的位置 */
const SLOTS: Pt[] = [[-355, -285], [355, -285], [-355, 290], [355, 290], [0, -290], [0, 300], [375, 0], [-375, 0]]
/** 每座城市的貼紙貼在離它最近的空位，畫一條線連回去，才不會蓋住地圖 */
function pinCities(c: Ctx, a: YearArt, xy: (lat: number, lng: number) => Pt) {
    const where = new Map<string, Pt>()
    for (const p of a.r.trips.flatMap(t => t.entry.path)) { const n = nearestCity(p); if (n && !where.has(`city:${n.country}:${n.name}`)) where.set(`city:${n.country}:${n.name}`, xy(p.lat, p.lng)) }
    const free = [...SLOTS], put: { id: string; from: Pt; to: Pt }[] = []
    for (const id of cityBadges(a).slice(0, 6)) {
        const from = where.get(id)
        if (!from) continue
        const far = (s: Pt) => { const d = Math.hypot(s[0] - from[0], s[1] - from[1]); return d < 150 ? 900 + d : d }
        free.sort((x, y) => far(x) - far(y))
        put.push({ id, from, to: free.shift()! })
    }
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
    if (a.maps.length) {
        at(c, 540, 510, 0.012, 1, () => {
            curl(c, -480, -420, 960, 840)
            shape(c, rect(c, -480, -420, 960, 840), [-480, -420, 960, 840], '#FCFCFA', 1, { fa: 0.35 })
            pinCities(c, a, paintMap(c, a, 908, 788))
        })
        tape(c, 540, 88, -0.04, 300, '#8CC5D6', 'dot', '#F2FCFF')
    } else {
        // 日本、台灣、韓國以外沒有地圖：把城市寫在筆記紙上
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
    if (!a.maps.length) cityBadges(a).slice(0, 2).forEach((id, i) => badge(c, a, id, i ? 230 : 850, 850, i ? -0.1 : 0.1, 205))
    label(c, 540, 1140, -0.014, 820, 230, '#fff', 8, [{ t: count, s: 78 }, { t: names, s: 48, c: '#4B5A63' }])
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
    ;({ cover, months, map, best, stickers, end: (q: Ctx, x: YearArt) => end(q, x, money) })[kind](c, a)
    light(c, H)
    return el
}
