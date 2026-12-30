/**
 * 桌上拼貼：切割墊上放照片、撕邊紙條、便利貼、地圖和收據。
 * 影片時東西一件一件落到桌上、字一筆一筆寫出來，換張是鏡頭往右移。
 */
import type { CardSpec } from '../../../utils/recapCards'
import { clipChars, clipSentences, projectRoutes, visibleQuotes } from '../../../utils/recapCards'
import { spendRemark, splitTitle, stickersOf, topSpend, type StickerId } from '../../../utils/recapScene'
import { mapShotKey, statsMapBox } from '../recapCardDraw'
import { drawQr } from '../recapQr'
import type { MapShot } from '../recapMapShot'
import {
    BLUE, clip, curl, drop, INK, light, mat, PEN, pencil, penLine, postmark, print, rect, ring, shape, squig, stamp, sticky, tape, torn, write,
} from './collageParts'
import { at, back, box, clamp, DONE, fiber, fitLines, fitSize, HAND, inout, lerp, measure, newCanvas, NUM, out, rnd, seg, text, W, wrap, type Ctx, type Pt, type Stage } from './kit'
import { drawLandmark, landmarkOf } from './landmark'
import { coverPhotos, coverTitle, dayStory, people } from './story'
import { sticker, STICKER_ART, stickerImage } from './stickers'

const tall = (st: Stage) => st.h > 1500
const HANDW = { f: HAND, c: INK }

/** 貼紙「啪」一下貼上去 */
function stick(c: Ctx, p: number, t0: number, x: number, y: number, rot: number, s: number, id: StickerId) {
    const k = seg(p, t0, 0.25)
    if (k) sticker(c, x, y, rot, s * back(k), stickerImage(id, STICKER_ART[id]))
}

/** 每天一張主貼紙，盡量不重複；有 AI 畫的景點就用那張 */
function daySticker(st: Stage, index: number): StickerId {
    const used = new Set<StickerId>()
    let pick: StickerId = 'camera'
    for (const d of st.d.recap.days.slice(0, index + 1)) {
        const all = stickersOf(d)
        pick = all.find(s => !used.has(s)) || all[0]
        used.add(pick)
    }
    return pick
}
function stickDay(c: Ctx, st: Stage, index: number, p: number, t0: number, x: number, y: number, rot: number, s: number) {
    const lm = landmarkOf(st.d, index)
    if (!lm) { stick(c, p, t0, x, y, rot, s, daySticker(st, index)); return }
    const k = seg(p, t0, 0.25)
    if (k) sticker(c, x, y, rot, s * 1.18 * back(k), stickerImage(`lm:${JSON.stringify(lm.shapes)}`, q => { q.translate(-135, -140); q.scale(1.35, 1.35); drawLandmark(q, lm.shapes) }))
}

// ── 地圖 ──

const papers = new WeakMap<MapShot, HTMLCanvasElement>()
/** 把灰白的地圖底圖換成紙本地圖的顏色（照明暗對應，路名和海岸線都還在） */
function paperMap(shot: MapShot): HTMLCanvasElement {
    const hit = papers.get(shot)
    if (hit) return hit
    const [el, c] = newCanvas(shot.image.width, shot.image.height)
    c.drawImage(shot.image, 0, 0)
    const img = c.getImageData(0, 0, el.width, el.height)
    const ramp: Array<[number, number[]]> = [[0, [43, 58, 66]], [0.55, [112, 138, 142]], [0.78, [176, 212, 224]], [0.86, [205, 222, 206]], [0.95, [240, 242, 228]], [1, [252, 252, 246]]]
    const lut = Array.from({ length: 256 }, (_, v) => {
        const x = v / 255
        const j = Math.max(1, ramp.findIndex(r => r[0] >= x))
        const [a, b] = [ramp[j - 1], ramp[j]]
        return a[1].map((q, n) => Math.round(lerp(q, b[1][n], (x - a[0]) / (b[0] - a[0]))))
    })
    for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.round(img.data[i] * 0.3 + img.data[i + 1] * 0.59 + img.data[i + 2] * 0.11)
        ;[img.data[i], img.data[i + 1], img.data[i + 2]] = lut[v]
    }
    c.putImageData(img, 0, 0)
    papers.set(shot, el)
    return el
}

/** 整趟的點連成一條手繪線，每段稍微彎一點 */
function handRoute(days: Pt[][]): Pt[] {
    const pts = days.flat().filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 14)
    if (pts.length < 2) return pts
    const line: Pt[] = []
    for (let i = 0; i < pts.length - 1; i++) {
        const [a, b] = [pts[i], pts[i + 1]]
        const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9))
        const bx = (a[1] - b[1]) * 0.08, by = (b[0] - a[0]) * 0.08
        for (let j = 0; j < n; j++) {
            const t = j / n, q = 4 * t * (1 - t)
            line.push([lerp(a[0], b[0], t) + bx * q, lerp(a[1], b[1], t) + by * q])
        }
    }
    line.push(pts[pts.length - 1])
    return line
}

function mapSheet(c: Ctx, st: Stage, w: number, h: number, k: number, rk: number) {
    const { d } = st
    const shot = d.maps.get(mapShotKey(st.h > 1500 ? 'story' : 'post', st.theme))
    const x = -w / 2, y = -h / 2
    shape(c, rect(c, x, y, w, h), [x, y, w, h], shot ? '#F0F2E4' : '#EFF1E4', k, { fa: 0.35 })
    c.save()
    rect(c, x, y, w, h)()
    c.clip()
    if (shot) c.drawImage(paperMap(shot), x, y, w, h)
    c.strokeStyle = 'rgba(60,90,100,.14)'
    c.lineWidth = 1.5
    for (let i = -4; i <= 4; i++) {
        c.beginPath()
        c.moveTo((i * w) / 8, y)
        c.lineTo((i * w) / 8, -y)
        c.moveTo(x, (i * h) / 8)
        c.lineTo(-x, (i * h) / 8)
        c.stroke()
    }
    const routes: Pt[][] = shot
        ? shot.routes.map(r => r.map((q): Pt => [x + (q.x * w) / shot.image.width, y + (q.y * h) / shot.image.height]))
        : projectRoutes(d.recap.days.map(dd => dd.stops), { x, y, w, h }, 130).map(r => r.map((q): Pt => [q.x, q.y]))
    penLine(c, rk, handRoute(routes), PEN, 7)
    // 每天標一個主要地點，太擠的就不標
    const taken: Array<[number, number, number, number]> = []
    routes.forEach((r, i) => {
        if (!r.length) return
        const day = d.recap.days[i]
        const story = dayStory(d, i)
        const placed = day.stops.filter(s => s.lat != null && s.lng != null)
        const at0 = Math.max(0, placed.findIndex(s => s.title === story.place))
        const q = seg(rk, (i / routes.length) * 0.85, 0.1)
        if (!q) return
        const [px, py] = r[at0] || r[0]
        const name = clipChars(placed[at0]?.title || story.place, 7)
        const tw = measure(c, name, { s: 42, f: HAND })
        const right = px + 24 + tw > w / 2 - 20
        const above = py > 0
        const tx = clamp(right ? px - tw : px - 10, x + 24, w / 2 - 24 - tw), ty = above ? py - 26 : py + 58
        const rectOf: [number, number, number, number] = [tx, ty - 40, tx + tw, ty + 10]
        const clash = taken.some(b => b[0] < rectOf[2] && b[2] > rectOf[0] && b[1] < rectOf[3] && b[3] > rectOf[1])
        at(c, px, py, 0, back(q), () => {
            c.fillStyle = '#fff'
            c.strokeStyle = PEN
            c.lineWidth = 6
            c.beginPath()
            c.arc(0, 0, 13, 0, 7)
            c.fill()
            c.stroke()
        })
        if (clash) return
        taken.push(rectOf)
        c.save()
        c.globalAlpha = q
        c.font = `700 42px ${HAND}`
        c.lineWidth = 11
        c.lineJoin = 'round'
        c.strokeStyle = 'rgba(250,252,248,.92)'
        c.strokeText(name, tx, ty)
        c.fillStyle = INK
        c.fillText(name, tx, ty)
        c.restore()
    })
    // 摺痕
    for (const q of [-w / 6, w / 6]) crease(c, q - 26, 0, q + 26, 0, [q - 26, y, 52, h])
    crease(c, 0, -26, 0, 26, [x, -26, w, 52])
    fiber(c, x, y, w, h, 0.4)
    if (shot) text(c, '© OpenStreetMap', w / 2 - 18, h / 2 - 18, { s: 20, w: 500, c: 'rgba(38,49,58,.75)', al: 'right' })
    c.restore()
}
function crease(c: Ctx, x0: number, y0: number, x1: number, y1: number, area: [number, number, number, number]) {
    const g = c.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(0.49, 'rgba(20,40,50,.13)')
    g.addColorStop(0.51, 'rgba(255,255,255,.48)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.fillRect(...area)
}

// ── 紙張版面 ──

/** 活頁筆記紙：上面一排孔、橫線、紅色直線 */
function notebook(c: Ctx, w: number, h: number, k: number, y0: number, step: number) {
    const x = -w / 2, y = -h / 2
    curl(c, x, y, w, h)
    shape(c, rect(c, x, y, w, h), [x, y, w, h], '#FBFCFB', k, { fa: 0.4 })
    c.fillStyle = '#1F574F'
    for (let q = x + 34; q < x + w - 34; q += 56) {
        box(c, q, y + 18, 20, 30, 6)
        c.fill()
    }
    c.strokeStyle = 'rgba(90,140,175,.38)'
    c.lineWidth = 2
    for (let q = y0; q < y + h - 20; q += step) {
        c.beginPath()
        c.moveTo(x + 10, q)
        c.lineTo(x + w - 10, q)
        c.stroke()
    }
    c.strokeStyle = 'rgba(214,90,90,.45)'
    c.beginPath()
    c.moveTo(x + 128, y + 66)
    c.lineTo(x + 128, y + h)
    c.stroke()
}

/** 打勾的方框 */
function check(c: Ctx, x: number, y: number, k: number) {
    c.strokeStyle = '#5B6870'
    c.lineWidth = 3.5
    box(c, x, y, 50, 50, 8)
    c.stroke()
    penLine(c, k, Array.from({ length: 22 }, (_, j): Pt => (j < 8 ? [x + 8 + j * 2.4, y + 22 + j * 2.6] : [x + 27 + (j - 8) * 3.4, y + 42 - (j - 8) * 4.6])), PEN, 8)
}

// ── 每一種圖卡 ──

function cover(c: Ctx, st: Stage, p: number) {
    const { d, h } = st, T = tall(st)
    const ph = coverPhotos(d)
    const lines = splitTitle(coverTitle(d))
    const size = Math.min(...lines.map(l => fitSize(c, l, 800, { s: lines.length > 1 ? 104 : 124, f: HAND })))
    const th = lines.length > 1 ? 116 + size * 2.3 : 236
    const ty = h * (T ? 0.765 : 0.79) - (lines.length > 1 ? 40 : 0)
    if (ph.length === 3) {
        drop(c, p, 0.05, T ? 330 : 315, h * 0.215, -0.11, k => print(c, ph[1], 500, 375, k))
        drop(c, p, 0.2, 790, h * 0.27, 0.085, k => print(c, ph[2], 430, 430, k))
        drop(c, p, 0.38, 520, h * 0.475, -0.03, k => {
            print(c, ph[0], 760, T ? 620 : 520, k)
            tape(c, -310, T ? -330 : -280, -0.5, 230, '#EDA9BA', 'leaf', '#FFF1F3')
            tape(c, 330, T ? -325 : -275, 0.42, 200, '#F0C24B', 'stripe', '#FFF3C9')
        })
    } else if (ph.length) {
        if (ph[1]) drop(c, p, 0.05, 700, h * 0.21, 0.08, k => print(c, ph[1], 560, 400, k))
        const w = 820, ht = T ? 800 : ph[1] ? 560 : 680
        drop(c, p, 0.25, 520, h * (ph[1] ? 0.455 : 0.38), -0.03, k => {
            print(c, ph[0], w, ht, k)
            tape(c, -w / 2 + 50, -ht / 2 - 14, -0.5, 230, '#EDA9BA', 'leaf', '#FFF1F3')
            tape(c, w / 2 - 50, -ht / 2 - 10, 0.42, 200, '#F0C24B', 'stripe', '#FFF3C9')
        })
    } else if (d.showMap || d.cover === 'map') {
        drop(c, p, 0.05, 540, h * 0.36, -0.018, k => {
            const b = statsMapBox(T ? 'story' : 'post', st.theme)
            mapSheet(c, st, b.w, b.h, k, inout(seg(p, 0.45, 1.2)))
            tape(c, -b.w / 2 + 34, -b.h / 2 + 14, -0.72, 210, '#EDA9BA', 'leaf', '#FFF1F3')
            tape(c, b.w / 2 - 34, -b.h / 2 + 14, 0.72, 210, '#F0C24B', 'stripe', '#FFF3C9')
        })
    } else {
        // 沒照片也不放地圖：航空信封，貼滿這趟的貼紙
        drop(c, p, 0.05, 540, h * 0.37, -0.03, k => envelope(c, 900, T ? 860 : 660, k))
        const ids = [...new Set(d.recap.days.flatMap(x => stickersOf(x)))].filter(s => s !== 'plane').slice(0, 5)
        const spots: Pt[] = [[300, 0.27], [560, 0.35], [800, 0.26], [330, 0.47], [770, 0.47]]
        ids.forEach((id, i) => stick(c, p, 0.4 + i * 0.14, spots[i][0], h * spots[i][1], (i % 2 ? 1 : -1) * 0.12, 0.95, id))
    }
    drop(c, p, 0.75, 540, ty, 0.012, k => {
        torn(c, -470, -th / 2, 940, th, '#fff', 3, k)
        lines.forEach((l, i) => write(c, l, 0, size * 0.34 + (i - (lines.length - 1) / 2) * size * 1.15, seg(p, 0.95 + i * 0.45, 0.6), { ...HANDW, s: size, al: 'center' }))
    })
    const y2 = ty + th / 2 + 46, who = people(d)
    const date = d.dateRange || `${d.recap.stats.days} 天`
    drop(c, p, 1.2, who ? 320 : 540, y2 + 6, -0.035, k => {
        torn(c, -235, -50, 470, 100, '#F6D667', 9, k)
        text(c, date, 0, 17, { ...HANDW, s: fitSize(c, date, 400, { s: 50, f: HAND }), al: 'center' })
    })
    if (who) drop(c, p, 1.32, 770, y2, 0.03, k => {
        torn(c, -225, -50, 450, 100, '#A9D3E4', 19, k)
        text(c, who, 0, 17, { ...HANDW, s: fitSize(c, who, 390, { s: 46, f: HAND }), al: 'center' })
    })
    stick(c, p, 1.5, 930, ty - th / 2 - 48, 0.16, 0.78, st.mood.plane ? 'plane' : 'suitcase')
    const first = d.recap.days.findIndex(x => stickersOf(x).length > 1)
    stickDay(c, st, Math.max(0, first), p, 1.65, 140, ty - th / 2 - 56, -0.14, 0.66)
}

function envelope(c: Ctx, w: number, h: number, k: number) {
    const x = -w / 2, y = -h / 2
    curl(c, x, y, w, h)
    shape(c, rect(c, x, y, w, h), [x, y, w, h], '#F7F0DE', k)
    c.save()
    rect(c, x, y, w, h)()
    c.clip()
    c.lineWidth = 26
    for (let i = 0; i < (w + h) / 40; i++) {
        c.strokeStyle = i % 2 ? '#C9473B' : '#3B6FA3'
        for (const s of [y + 13, -y - 13]) { c.beginPath(); c.moveTo(x + i * 58, s); c.lineTo(x + i * 58 + 34, s); c.stroke() }
        for (const s of [x + 13, -x - 13]) { c.beginPath(); c.moveTo(s, y + i * 58); c.lineTo(s, y + i * 58 + 34); c.stroke() }
    }
    c.restore()
}

function stats(c: Ctx, st: Stage, p: number) {
    const { d, h } = st, s = d.recap.stats, T = tall(st)
    if (d.showMap) {
        const b = statsMapBox(T ? 'story' : 'post', st.theme)
        drop(c, p, 0.05, 540, h * 0.36, -0.018, k => {
            mapSheet(c, st, b.w, b.h, k, inout(seg(p, 0.45, 1.35)))
            tape(c, -b.w / 2 + 34, -b.h / 2 + 14, -0.72, 210, '#F0C24B', 'grid', '#FFF7DA')
            tape(c, b.w / 2 - 34, -b.h / 2 + 14, 0.72, 210, '#8CC5D6', 'dot', '#F2FCFF')
        })
    } else {
        // 不放地圖：改放每天一行的清單
        const days = d.recap.days.slice(0, 7), step = (T ? 880 : 580) / (days.length + 1), hh = T ? 1010 : 800
        drop(c, p, 0.05, 540, h * 0.36, -0.014, k => {
            notebook(c, 880, hh, k, -hh / 2 + 160, step)
            days.forEach((_, i) => {
                const story = dayStory(d, i), o = { ...HANDW, s: Math.min(54, step * 0.62) }
                write(c, wrap(c, `${i + 1}　${story.place}`, 700, o, 1)[0], -285, -hh / 2 + 160 + step * (i + 1) - step * 0.22, seg(p, 0.35 + i * 0.12, 0.3), o)
            })
        })
    }
    const big = s.km || s.stops, unit = s.km ? '公里' : '個地方'
    drop(c, p, 0.75, 325, h * 0.76, -0.05, k => {
        sticky(c, 500, 430, '#F8DC6A', k)
        text(c, s.km ? '一路走了' : '一共去了', -205, -118, { ...HANDW, s: 56 })
        const n = big.toLocaleString()
        text(c, n, -10, 82, { s: fitSize(c, n, 430, { s: 220, f: HAND }), f: HAND, c: PEN, al: 'center' })
        text(c, unit, 208, 168, { ...HANDW, s: 58, al: 'right' })
    })
    const rows: Array<[number, string]> = [[s.days, '天']]
    if (s.km) rows.push([s.stops, '個地方'])
    if (s.diaries) rows.push([s.diaries, '篇日記'])
    if (rows.length < 3 && s.photos) rows.push([s.photos, '張照片'])
    drop(c, p, 0.95, 775, h * 0.775, 0.045, k => {
        sticky(c, 410, 430, '#F1B4C4', k)
        rows.forEach(([n, u], i) => {
            const y = -88 + (i + (3 - rows.length) / 2) * 124
            text(c, n, -22, y, { ...HANDW, s: fitSize(c, String(n), 150, { s: 100, f: HAND }), al: 'right' })
            text(c, u, 2, y - 3, { ...HANDW, s: 52 })
        })
    })
    stick(c, p, 1.5, 565, h * 0.615, -0.1, 0.6, 'camera')
}

function day(c: Ctx, st: Stage, p: number, index: number) {
    const { h } = st, T = tall(st), s = dayStory(st.d, index), f = s.n % 2 ? 1 : -1
    if (!s.photos.length) { dayList(c, st, p, index); return }
    const ph = T ? 760 : 590, cy = h * (T ? 0.36 : 0.355)
    drop(c, p, 0.05, 540, cy, -0.028 * f, k => {
        // 右下角要貼郵票的話，字寫短一點
        print(c, s.photos[0], 860, ph, k, wrap(c, `${s.date} ${s.place}`, s.photos[1] && f > 0 ? 540 : 840, { s: 48, f: HAND }, 1)[0])
        if (f > 0) tape(c, 0, -ph / 2 - 26, 0.02, 300, '#EDA9BA', 'leaf', '#FFF1F3')
        else clip(c, -330, -ph / 2 - 22, 0.06)
    })
    // 沒寫日記就寫去過哪些地方
    const words = s.quote || s.places.filter(x => x !== s.place).slice(0, 3).join('、') || `第 ${s.n} 天`
    const y = h * (T ? 0.795 : 0.805)
    strip(c, p, y, words, s.n, 0.5)
    const [m, dd] = s.date.replace(/（.*/, '').split('/')
    if (s.photos[1] && f > 0) {
        drop(c, p, 1.2, 900, y - 262, 0.07, k => stamp(c, s.photos[1], 190, 230, k, dd ? `${m}/${dd}` : ''))
        if (dd) postmark(c, 745, y - 262, -0.14, seg(p, 1.65, 0.2), clipChars(s.place, 6).replace('…', ''), `${m}.${dd}`)
    }
    stickDay(c, st, index, p, 1.35, 905, y + 105, f > 0 ? 0.1 : -0.06, 0.8)
}

/** 撕邊紙條上手寫一兩句話 */
function strip(c: Ctx, p: number, y: number, words: string, n: number, t0: number) {
    drop(c, p, t0, 520, y, n % 2 ? 0.018 : -0.018, k => {
        torn(c, -450, -150, 900, 300, n % 2 ? '#fff' : '#DCEBF0', n * 7, k)
        const q = fitLines(c, words, 770, [60, 50], 2, { f: HAND }), l3 = q.lines.length > 2 || q.lines[q.lines.length - 1].endsWith('…')
        const r = l3 ? fitLines(c, words, 770, [46], 3, { f: HAND }) : q
        const lh = r.s * 1.4, y0 = r.s * 0.34 - ((r.lines.length - 1) * lh) / 2 - 8
        r.lines.forEach((l, i) => write(c, l, -385, y0 + i * lh, seg(p, t0 + 0.22 + i * 0.35, 0.5), { ...HANDW, s: r.s }))
        const lastY = y0 + (r.lines.length - 1) * lh + 28
        penLine(c, seg(p, t0 + 1, 0.3), squig(-385, lastY, Math.min(500, measure(c, r.lines[r.lines.length - 1], { s: r.s, f: HAND }))), PEN, 6)
    })
}

/** 沒有照片的那天：筆記紙上的打勾清單 */
function dayList(c: Ctx, st: Stage, p: number, index: number) {
    const { h } = st, T = tall(st), s = dayStory(st.d, index), few = !s.quote && s.places.length < 3, w = 850
    // 只去一兩個地方的日子：紙短一點、貼紙貼大一點，才不會空一大片
    const hh = s.quote ? (T ? 1080 : 840) : (T ? 1260 : 1010) - (few ? 130 : 0)
    const cy = h * (s.quote ? (T ? 0.38 : 0.375) : 0.475), rows = s.quote ? 6 : few ? 5 : 7, list = s.places.slice(0, rows)
    drop(c, p, 0.05, 520, cy, -0.014, k => {
        const x = -w / 2, step = (hh - 230) / (rows + 0.6), y0 = -hh / 2 + 200
        notebook(c, w, hh, k, y0, step)
        write(c, `${s.date} 第 ${s.n} 天`, x + 150, y0 - 24, seg(p, 0.4, 0.35), { s: 68, f: HAND, c: BLUE })
        list.forEach((name, i) => {
            const q = y0 + step * (i + 1) - 20, o = { ...HANDW, s: fitSize(c, clipChars(name, 16), 660, { s: 62, f: HAND }) }
            write(c, clipChars(name, 16), x + 150, q, seg(p, 0.6 + i * 0.13, 0.3), o)
            check(c, x + 48, q - 48, seg(p, 0.8 + i * 0.13, 0.14))
        })
        if (s.places.length > list.length) text(c, `…還有 ${s.places.length - list.length} 個`, x + w - 40, y0 - 24, { ...HANDW, s: 38, al: 'right' })
    })
    if (p > 0.4) tape(c, 520, cy - hh / 2 - 4, -0.03, 260, s.n % 2 ? '#8CC5D6' : '#EDA9BA', s.n % 2 ? 'dot' : 'leaf', '#F8FCFF')
    const y = h * (T ? 0.8 : 0.825)
    if (s.quote) strip(c, p, y, s.quote, s.n, 0.95)
    if (few) stickDay(c, st, index, p, 1.2, 590, cy + hh * 0.245, -0.07, 1.5)
    else stickDay(c, st, index, p, 1.6, s.quote ? 915 : 880, s.quote ? y - 215 : cy + hh / 2 - 70, 0.1, s.quote ? 0.85 : 0.95)
}

function ratings(c: Ctx, st: Stage, p: number) {
    const { d, h } = st, T = tall(st), hh = T ? 1120 : 900, w = 860, bad = d.recap.letdowns[0]
    const list = d.recap.favorites.slice(0, 3)
    drop(c, p, 0.05, 530, h * (bad ? 0.43 : 0.48), 0.012, k => {
        const step = hh * 0.093, y0 = -hh / 2 + 200
        notebook(c, w, hh, k, y0, step)
        write(c, '大家最愛', -w / 2 + 150, y0 - 26, seg(p, 0.35, 0.35), { s: 84, f: HAND, c: PEN })
        list.forEach((s, i) => {
            const q = y0 + step * (i * 2.6 + 1.6) - 18
            text(c, i + 1, -w / 2 + 68, q + 8, { s: 104, f: HAND, c: PEN, al: 'center', a: seg(p, 0.6 + i * 0.25, 0.2) })
            const name = clipChars(s.title, 14)
            write(c, name, -w / 2 + 150, q, seg(p, 0.6 + i * 0.25, 0.35), { ...HANDW, s: fitSize(c, name, 660, { s: 70, f: HAND }) })
            write(c, wrap(c, `${s.upBy.join('、')} 說讚`, 640, { s: 42, f: HAND }, 1)[0], -w / 2 + 150, q + step, seg(p, 0.75 + i * 0.25, 0.3), { s: 42, f: HAND, c: BLUE })
        })
        clip(c, w / 2 - 90, -hh / 2 - 14, 0.05)
    })
    if (bad) drop(c, p, 1.35, 400, h * 0.84, -0.03, k => {
        sticky(c, 640, 260, '#A9D3E4', k)
        text(c, '踩雷', -280, -46, { s: 52, f: HAND, c: PEN })
        const name = clipChars(bad.title, 14)
        write(c, name, -280, 56, seg(p, 1.55, 0.3), { ...HANDW, s: fitSize(c, name, 560, { s: 62, f: HAND }) })
    })
    stick(c, p, 1.6, bad ? 880 : 860, h * (bad ? 0.83 : 0.84), 0.12, 0.92, 'camera')
}

function spend(c: Ctx, st: Stage, p: number) {
    const { d, h } = st, T = tall(st), s = d.recap.spend, cats = topSpend(d.recap)
    const w = 720, hh = T ? 1330 : 1110, x = -w / 2, y = -hh / 2, TK = '#363C42'
    drop(c, p, 0.05, 500, h * 0.485, -0.018, k => {
        const edge = () => {
            c.beginPath()
            for (let i = 0; i <= 36; i++) c.lineTo(x + (w * i) / 36, y + (i % 2 ? 12 : 0))
            for (let i = 36; i >= 0; i--) c.lineTo(x + (w * i) / 36, -y - (i % 2 ? 12 : 0))
            c.closePath()
        }
        curl(c, x, y, w, hh)
        shape(c, edge, [x, y, w, hh], '#FBFBF9', k, { fa: 0.25 })
        c.save()
        edge()
        c.clip()
        const g = c.createLinearGradient(0, y, 0, -y)
        for (const [q, a] of [[0, 0.1], [0.06, 0], [0.3, 0], [0.36, 0.05], [0.42, 0], [0.68, 0], [0.74, 0.045], [0.8, 0], [1, 0.09]]) g.addColorStop(q, `rgba(30,40,45,${a})`)
        c.fillStyle = g
        c.fillRect(x, y, w, hh)
        c.restore()
        const name = clipChars(d.recap.title || '這趟旅程', 14)
        text(c, name, 0, y + 112, { s: fitSize(c, name, 600, { s: 66, w: 700 }), c: TK, al: 'center' })
        const sub = [d.dateRange, d.travelers.length > 1 ? `${d.travelers.length} 人` : ''].filter(Boolean).join('　')
        text(c, sub, 0, y + 168, { s: 38, w: 500, c: TK, al: 'center' })
        const dash = (q: number) => {
            c.setLineDash([9, 8])
            c.strokeStyle = TK
            c.lineWidth = 2.5
            c.beginPath()
            c.moveTo(x + 52, q)
            c.lineTo(-x - 52, q)
            c.stroke()
            c.setLineDash([])
        }
        dash(y + 205)
        const step = (hh - 205 - 440) / 4
        cats.forEach((cat, i) => {
            const q = y + 205 + step * (i + 0.64 + (4 - cats.length) / 2), a = seg(p, 0.35 + i * 0.11, 0.12)
            text(c, clipChars(cat.name, 5), x + 56, q, { s: 50, w: 500, c: TK, a })
            text(c, `${cat.pct}%`, 36, q, { s: 44, w: 600, f: NUM, c: '#6E777C', al: 'right', a })
            const v = d.money(cat.amount)
            text(c, v, -x - 56, q, { s: fitSize(c, v, 250, { s: 62, w: 600, f: NUM }), w: 600, f: NUM, c: TK, al: 'right', a })
        })
        dash(-y - 420)
        const total = d.money(s.total), ts = fitSize(c, total, 440, { s: 122, w: 800, f: NUM }), tw = measure(c, total, { s: ts, w: 800, f: NUM })
        text(c, '合計', x + 56, -y - 296, { s: 56, w: 900, c: TK })
        text(c, total, -x - 56, -y - 288, { s: ts, w: 800, f: NUM, c: TK, al: 'right' })
        text(c, d.travelers.length > 1 ? `每人 ${d.money(s.perPerson)}` : `每天 ${d.money(s.perDay)}`, -x - 56, -y - 188, { s: 50, w: 600, f: NUM, c: TK, al: 'right' })
        c.fillStyle = TK
        for (let i = 0, bx = x + 150; bx < -x - 150; i++) {
            const bar = 2 + Math.floor(rnd(i + 3) * 3) * 2.6
            c.fillRect(bx, -y - 150, bar, 84)
            bx += bar + 3 + Math.floor(rnd(i + 70) * 3) * 2.4
        }
        penLine(c, seg(p, 1.05, 0.5), ring(-x - 56 - tw / 2, -y - 332, tw / 2 + 44, 84), PEN, 8)
    })
    if (p > 1.35) at(c, (1 - out(seg(p, 1.35, 0.3))) * 500, 0, 0, 1, () => pencil(c, 620, h * (T ? 0.885 : 0.945), -0.2))
    const [a, b] = spendRemark(d.recap, d.money)
    drop(c, p, 1.45, 225, h * (T ? 0.83 : 0.87), -0.07, k => {
        sticky(c, 350, 250, '#F8DC6A', k)
        text(c, a, -140, -28, { ...HANDW, s: fitSize(c, a, 290, { s: 56, f: HAND }) })
        write(c, b, -140, 58, seg(p, 1.65, 0.3), { s: fitSize(c, b, 290, { s: 68, f: HAND }), f: HAND, c: PEN })
    })
}

/** 小結、語錄共用：一張信紙寫一段話 */
function letter(c: Ctx, st: Stage, p: number, o: { head: string; body: string; sign: string; color: string; art: StickerId; stamp?: HTMLImageElement; rot: number }) {
    const { h } = st, T = tall(st), w = 900, hh = T ? 1080 : 900, x = -w / 2, y = -hh / 2
    drop(c, p, 0.05, 540, h * 0.47, o.rot, k => {
        curl(c, x, y, w, hh)
        torn(c, x, y, w, hh, o.color, 41, k)
        text(c, o.head, x + 76, y + 128, { s: 62, f: HAND, c: PEN, a: seg(p, 0.3, 0.2) })
        penLine(c, seg(p, 0.35, 0.3), squig(x + 76, y + 156, measure(c, o.head, { s: 62, f: HAND })), PEN, 5)
        // 字盡量大，但不能壓到下面的署名
        const top = y + 200, room = hh - 200 - 150, sizes = T ? [80, 68, 60, 52] : [74, 62, 54, 47, 42]
        const s = sizes.find(q => wrap(c, o.body, w - 152, { s: q, f: HAND }).length * q * 1.5 <= room) || sizes[sizes.length - 1]
        const r = fitLines(c, o.body, w - 152, [s], Math.floor(room / (s * 1.5)), { f: HAND }), lh = r.s * 1.5, y0 = top + (room - r.lines.length * lh) * 0.35 + r.s
        r.lines.forEach((l, i) => write(c, l, x + 76, y0 + i * lh, seg(p, 0.5 + (i * 1.3) / r.lines.length, 0.4), { ...HANDW, s: r.s }))
        if (o.sign) write(c, o.sign, -x - 76, -y - 76, seg(p, 1.8, 0.3), { s: 50, f: HAND, c: BLUE, al: 'right' })
        if (o.stamp) stamp(c, o.stamp, 170, 200, k, '')
    })
    if (p > 0.4) tape(c, 540 - (o.rot > 0 ? 260 : -260), h * 0.47 - hh / 2, o.rot > 0 ? -0.22 : 0.2, 220, '#F0C24B', 'stripe', '#FFF3C9')
    stick(c, p, 1.6, 200, h * 0.47 + hh / 2 + 50, -0.12, 1, o.art)
}

function awards(c: Ctx, st: Stage, p: number) {
    const { d, h } = st, T = tall(st), list = (d.text?.awards || []).slice(0, 3)
    drop(c, p, 0.05, 540, h * 0.135, -0.015, k => {
        torn(c, -330, -80, 660, 160, '#fff', 23, k)
        write(c, list.length > 1 ? '這趟的 MVP' : '這趟的獎項', 0, 30, seg(p, 0.25, 0.4), { ...HANDW, s: 88, al: 'center' })
    })
    const cols = ['#F8DC6A', '#F1B4C4', '#A9D3E4'], hh = T ? 390 : 290, step = h * (T ? 0.225 : 0.24)
    list.forEach((a, i) => {
        const side = i % 2 ? 1 : -1, y = h * 0.35 + (i + (3 - list.length) / 2) * step
        drop(c, p, 0.5 + i * 0.35, 540 + side * 50, y, side * 0.022, k => {
            sticky(c, 800, hh, cols[i], k)
            text(c, clipChars(a.name, 10), -340, -hh / 2 + 92, { s: 54, f: HAND, c: BLUE })
            const r = fitLines(c, a.award, 680, [84, 70, 58], 2, { f: HAND })
            const y0 = -hh / 2 + 92 + (hh - 92) / 2 + r.s * 0.3 - ((r.lines.length - 1) * r.s * 1.15) / 2
            r.lines.forEach((l, j) => write(c, l, -340, y0 + j * r.s * 1.15, seg(p, 0.75 + i * 0.35 + j * 0.2, 0.35), { ...HANDW, s: r.s }))
            medal(c, 318, -hh / 2 + 78, i)
        })
    })
}

/** 手繪風的小獎章 */
function medal(c: Ctx, x: number, y: number, i: number) {
    at(c, x, y, 0.1 - i * 0.1, 1, () => {
        c.fillStyle = '#C9473B'
        for (const s of [-1, 1]) {
            c.beginPath()
            c.moveTo(0, 10)
            c.lineTo(s * 44, 84)
            c.lineTo(s * 22, 78)
            c.lineTo(s * 12, 98)
            c.fill()
        }
        c.fillStyle = '#E3A73A'
        c.beginPath()
        for (let q = 0; q < 32; q++) c.lineTo(Math.cos((q / 32) * Math.PI * 2) * (q % 2 ? 44 : 50), Math.sin((q / 32) * Math.PI * 2) * (q % 2 ? 44 : 50))
        c.fill()
        c.fillStyle = '#FFF4D6'
        c.beginPath()
        c.arc(0, 0, 34, 0, 7)
        c.fill()
        text(c, '讚', 0, 15, { s: 42, f: HAND, c: PEN, al: 'center' })
    })
}

/** 最後一張：一張貼著 QR Code 的紙條 */
function end(c: Ctx, st: Stage, p: number) {
    const { d, h } = st, T = tall(st), qr = d.qr, box = T ? 680 : 560, y = h * (T ? 0.52 : 0.555)
    drop(c, p, 0.05, 540, h * (T ? 0.2 : 0.155), -0.02, k => {
        torn(c, -440, -100, 880, 200, '#FBF6E9', 23, k)
        write(c, '下一趟，換你出發', 0, 34, seg(p, 0.25, 0.5), { ...HANDW, s: 92, al: 'center' })
    })
    drop(c, p, 0.5, 540, y, 0.012, k => {
        curl(c, -box / 2, -box / 2, box, box + 90)
        shape(c, rect(c, -box / 2, -box / 2, box, box + 90), [-box / 2, -box / 2, box, box + 90], '#FFFFFF', k)
        if (!qr) return
        drawQr(c, qr, -box / 2, -box / 2, box, INK)
        text(c, qr.host, 0, box / 2 + 34, { s: fitSize(c, qr.host, box - 90, { s: 34, w: 600 }), w: 600, c: BLUE, al: 'center' })
    })
    if (p > 0.8) tape(c, 540, y - box / 2 - 4, -0.05, 220, '#E58FA8', 'dot', '#FFE3EA')
    drop(c, p, 1.1, 430, h * (T ? 0.8 : 0.9), -0.03, k => {
        sticky(c, 640, 130, '#F8DC6A', k)
        write(c, '這趟用 Easy Trip 排的', 0, 20, seg(p, 1.3, 0.4), { ...HANDW, s: 56, al: 'center' })
    })
    stick(c, p, 1.6, 900, h * (T ? 0.79 : 0.885), 0.1, 1, 'plane')
}

const daysOf = (iso: string) => (iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : '')

function drawItems(c: Ctx, st: Stage, spec: CardSpec, p: number) {
    const { d } = st
    switch (spec.kind) {
        case 'cover': cover(c, st, p); break
        case 'stats': stats(c, st, p); break
        case 'day': day(c, st, p, spec.day ?? 0); break
        case 'ratings': ratings(c, st, p); break
        case 'spend': spend(c, st, p); break
        case 'awards': awards(c, st, p); break
        case 'end': end(c, st, p); break
        case 'summary':
            letter(c, st, p, { head: '這趟的小結', body: clipSentences(d.text?.summary || '', 80), sign: people(d), color: '#FBF6E9', art: 'suitcase', rot: -0.012 })
            break
        case 'quote': {
            const q = visibleQuotes(d.recap, d).find(x => x.uid === spec.uid)
            if (q) letter(c, st, p, { head: `${q.name}說`, body: clipChars(q.text, 80), sign: daysOf(q.date), color: '#DCEBF0', art: 'coffee', rot: 0.014 })
            break
        }
    }
}

export function drawCollageCard(c: Ctx, st: Stage, i: number) {
    mat(c, 0, st.h)
    drawItems(c, st, st.cards[i], DONE)
    light(c, st.h)
}

const SHIFT = 0.9
/** 動作到這個進度就全部做完，之後畫面不會再變 */
const SETTLED = 2.4
/** 做好的那張先存成一張圖，停著看和換張時直接貼，影片快很多 */
let settled: { st: Stage; i: number; k: number; el: HTMLCanvasElement } | null = null
function settledCard(st: Stage, i: number, k: number): HTMLCanvasElement {
    if (settled?.st === st && settled.i === i && settled.k === k) return settled.el
    const el = settled?.st === st && settled.k === k ? settled.el : newCanvas(Math.round(W * k), Math.round(st.h * k))[0]
    const c = el.getContext('2d')!
    c.setTransform(k, 0, 0, k, 0, 0)
    mat(c, 0, st.h)
    drawItems(c, st, st.cards[i], DONE)
    settled = { st, i, k, el }
    return el
}

/** 影片的第 t 秒 */
export function drawCollageFrame(c: Ctx, st: Stage, t: number) {
    const n = st.cards.length, i = Math.min(n - 1, Math.floor(t / st.sec)), lp = t - i * st.sec
    const q = i ? inout(seg(lp, 0, SHIFT)) : 1
    // 慢的影片動作也放慢；快的至少留半秒讓人看清楚做好的樣子
    const p = Math.max(0, i ? lp - 0.5 : lp) * (3.6 / st.sec), k = c.getTransform().a
    c.save()
    if (q === 1 && p >= SETTLED) c.drawImage(settledCard(st, i, k), 0, 0, W, st.h)
    else {
        c.translate(W * (1 - q), 0)
        if (q < 1) c.drawImage(settledCard(st, i - 1, k), -W, 0, W, st.h)
        mat(c, 0, st.h)
        drawItems(c, st, st.cards[i], p)
    }
    c.restore()
    light(c, st.h)
}
