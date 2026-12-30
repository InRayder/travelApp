/**
 * 一條鐵路：每張圖卡是一站，左右接成一整條路線。
 * 封面是飛機（有航班）或小車站，接著一天一站、天色從早到晚，花費和小結在晚上的城市。
 * 影片時鏡頭沿著路線往前開；圖卡並排時邊緣接得起來。
 */
import type { CardSpec } from '../../../utils/recapCards'
import { clipChars, clipSentences, visibleQuotes } from '../../../utils/recapCards'
import { railStops, splitTitle, topSpend } from '../../../utils/recapScene'
import { TRANSPORT_NAMES } from '../../../utils/recapScene'
import { box, clamp, DONE, fiber, fitLines, fitSize, grain, inout, lerp, MARKER, NUM, out, rnd, seg, shadow, text, W, wrap, type Ctx, type Stage } from './kit'
import { drawLandmark, landmarkOf } from './landmark'
import { airliner, bench, bus, car, CREAM, ferry, flap, INK, person, platform, poster, railcar, rods, roof, sign, station, travelers, vend, type Traveler } from './railParts'
import { cloud, col, farMt, ground, hill, house, night, openSea, platformTop, PORTAL, round, sea, seaSpans, track, tunnel, uAt, view, way, type Run } from './railWorld'
import { drawQr } from '../recapQr'
import { coverTitle, dayStory, people } from './story'

const LINE = ['#D8392F', '#2A7FB5', '#E39A22', '#4F8F5B', '#8A5A9E']
const GOLD = '#FFE3A0'
const tall = (h: number) => h > 1500

// ── 路線安排 ──

function setView(st: Stage, u: number, still: boolean) {
    const stops = railStops(st.cards, st.d.recap)
    const runs: Run[] = []
    stops.forEach((s, i) => {
        const last = runs[runs.length - 1]
        if (last?.vehicle === s.vehicle) { last.to = (i + 1) * W; return }
        // 換車的隧道放在兩站中間；下一站是花費的大樓時往前挪，免得擋到
        const at = i * W - (s.spec.kind === 'spend' ? 0.14 * W : 0)
        if (last) last.to = at
        runs.push({ from: last ? at : -W, to: (i + 1) * W, vehicle: s.vehicle })
    })
    runs[runs.length - 1].to += W * 2
    Object.assign(view, { u, cam: u * W, still, stops, runs, snow: st.mood.snow, season: st.mood.season, plane: st.mood.plane && st.cards[0]?.kind === 'cover' })
}
const tunnels = () => view.runs.slice(1).map(r => r.from)

// ── 天空、海、地面 ──

function sky(c: Ctx, H: number, t: number) {
    const step = view.still ? 6 : W
    for (let x = 0; x < W; x += step) {
        const v = uAt(x), g = c.createLinearGradient(0, 0, 0, H * 0.74)
        g.addColorStop(0, col('sky0', v))
        g.addColorStop(1, col('sky1', v))
        c.fillStyle = g
        c.fillRect(x, 0, step + 0.5, H)
    }
    // 星星
    for (let k = 0; k < 110; k++) {
        const x = rnd(k + Math.floor(view.still ? view.u * 170 : 0)) * W, a = night(x)
        if (a <= 0) continue
        c.fillStyle = `rgba(255,255,255,${a * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + k))) * (0.4 + 0.6 * rnd(k + 8))})`
        c.beginPath()
        c.arc(x, rnd(k + 300) * H * 0.5, 1.2 + rnd(k + 60) * 2.2, 0, 7)
        c.fill()
    }
    const disc = (x: number, y: number, rgb: string, rings: number[][]) => {
        for (const [r, a] of rings) {
            c.fillStyle = `rgba(${rgb},${a})`
            c.beginPath()
            c.arc(x, y, r, 0, 7)
            c.fill()
        }
    }
    const sun = sunAt(H)
    if (sun.a > 0) disc(sun.x, sun.y, '252,230,170', [[210, 0.13 * sun.a], [140, 0.2 * sun.a], [92, 0.3 * sun.a], [50, sun.a]])
    const firstNight = view.stops.findIndex(s => s.sky >= 5)
    // 月亮掛在花費那張（上面沒有屋頂）
    const spend = view.stops.findIndex(s => s.spec.kind === 'spend')
    const mx = view.still ? ((spend < 0 ? firstNight : spend) + 0.86) * W - view.cam : W * 0.86, ma = firstNight < 0 ? 0 : view.still ? 1 : night(0)
    if (ma > 0 && mx > -120 && mx < W + 120) {
        const my = H * 0.055 + 34
        disc(mx, my, '240,232,214', [[104, 0.07 * ma], [70, 0.1 * ma]])
        disc(mx, my, '255,244,210', [[40, ma]])
        for (const [a, b, r] of [[-12, -8, 8], [10, 6, 10], [-6, 16, 5]]) disc(mx + a, my + b, '220,200,150', [[r, 0.4 * ma]])
    }
    for (let k = 0; k < view.stops.length * 3; k++) {
        const x = k * 520 + rnd(k) * 220 - view.cam * (view.still ? 1 : 0.35) - (view.still ? 0 : t * 6)
        if (x > -300 && x < W + 300 && uAt(clamp(x, 0, W)) < 4.95) cloud(c, x, H * (k < 2 ? 0.6 : 0.08 + 0.36 * rnd(k + 2)), 0.75 + rnd(k) * 0.75)
    }
}

/** 太陽：影片裡從右上慢慢落到左邊的地平線；圖卡放在傍晚那一站 */
function sunAt(H: number) {
    if (view.still) {
        const i = view.stops.findIndex(s => s.sky >= 3.99 && s.sky < 4.6)
        return { x: (i + 0.17) * W - view.cam, y: H * 0.585, a: i < 0 ? 0 : 1 }
    }
    const v = uAt(0), k = clamp(v / 4)
    return { x: lerp(W * 0.95, W * 0.17, k), y: lerp(H * 0.07, H * 0.585, k ** 1.4), a: clamp((4.6 - v) * 2) }
}

function seaside(c: Ctx, st: Stage, H: number, t: number) {
    const y0 = H * 0.672, sun = sunAt(H)
    for (const [a, b] of seaSpans()) {
        const x0 = Math.max(-10, (a - 0.06) * W - view.cam), x1 = Math.min(W + 10, (b + 0.06) * W - view.cam)
        if (x1 <= x0) continue
        c.save()
        c.beginPath()
        c.rect(x0, y0, x1 - x0, H * 0.14)
        c.clip()
        const step = view.still ? 12 : W + 20
        for (let x = x0; x < x1; x += step) {
            const v = uAt(clamp(x, 0, W)), g = c.createLinearGradient(0, y0, 0, H * 0.79)
            g.addColorStop(0, col('sea0', v))
            g.addColorStop(0.3, col('sea1', v))
            g.addColorStop(1, col('sea2', v))
            c.fillStyle = g
            c.fillRect(x, y0, step + 0.5, H * 0.14)
        }
        const v = uAt(W / 2), glow = sun.a > 0 && v > 3.2 && v < 4.6
        for (let k = 0; k < 60 * (b - a); k++) {
            const yy = y0 + 4 + rnd(k) ** 1.4 * H * 0.11, w = 20 + rnd(k + 4) * 70 * (1 + (yy - y0) / 60)
            const x = (a + rnd(k + 7) * (b - a)) * W - view.cam
            c.fillStyle = 'rgba(255,236,205,.28)'
            c.fillRect(x - w / 2 + Math.sin(t * 2 + k) * 5, yy, w, 3)
        }
        if (glow) for (let k = 0; k < 50; k++) {
            const yy = y0 + 4 + rnd(k + 90) ** 1.4 * H * 0.11, w = 16 + rnd(k + 4) * 60 * (1 + (yy - y0) / 60)
            c.fillStyle = 'rgba(255,236,180,.65)'
            c.fillRect(sun.x + (rnd(k + 7) - 0.5) * (90 + (yy - y0) * 1.6) - w / 2 + Math.sin(t * 2 + k) * 5, yy, w, 3)
        }
        c.restore()
        for (let i = a; i < b; i++) {
            const x = i * W - view.cam
            if (x < -W || x > W) continue
            const day = st.cards[i].day
            const pair = day != null && st.d.recap.days[day].stops.some(s => /夫婦岩|二見/.test(s.title))
            if (pair) twinRocks(c, x + 0.49 * W, y0 + 34)
            else islet(c, x + 0.2 * W, y0 + 8)
            if (view.stops[i].ferry) ferry(c, x + 0.8 * W + t * 6, y0 + H * 0.05, t)
        }
    }
}
/** 夫婦岩：行程真的有去才畫 */
function twinRocks(c: Ctx, x: number, y: number) {
    c.fillStyle = '#3A2A3E'
    c.beginPath()
    c.moveTo(x - 150, y + 8)
    c.quadraticCurveTo(x - 140, y - 70, x - 104, y - 78)
    c.quadraticCurveTo(x - 70, y - 60, x - 62, y + 8)
    c.moveTo(x - 46, y + 8)
    c.quadraticCurveTo(x - 40, y - 38, x - 20, y - 42)
    c.quadraticCurveTo(x + 4, y - 30, x + 8, y + 8)
    c.fill()
    c.strokeStyle = '#F0E0C4'
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(x - 100, y - 66)
    c.quadraticCurveTo(x - 60, y - 34, x - 22, y - 34)
    c.stroke()
}
/** 小島和燈塔 */
function islet(c: Ctx, x: number, y: number) {
    const v = uAt(clamp(x, 0, W))
    c.fillStyle = '#F2E8D6'
    c.beginPath()
    c.moveTo(x + 18, y - 28)
    c.lineTo(x + 24, y - 92)
    c.lineTo(x + 42, y - 92)
    c.lineTo(x + 48, y - 28)
    c.fill()
    c.fillStyle = '#C8432F'
    c.fillRect(x + 21, y - 70, 24, 13)
    c.beginPath()
    c.moveTo(x + 19, y - 104)
    c.lineTo(x + 33, y - 118)
    c.lineTo(x + 47, y - 104)
    c.fill()
    c.fillStyle = v > 3.7 ? '#FFE9AE' : '#3C515C'
    c.fillRect(x + 24, y - 104, 18, 12)
    c.fillStyle = col('near', v)
    c.beginPath()
    c.moveTo(x - 110, y)
    c.quadraticCurveTo(x - 60, y - 42, x + 4, y - 32)
    c.quadraticCurveTo(x + 60, y - 38, x + 120, y)
    c.fill()
}

/** 高樓（城市的背景） */
function tower(c: Ctx, x: number, y: number, s: number, i: number) {
    const n = night(x), h = s * (2.6 + rnd(i + 3) * 2.6), w = s * (1.15 + rnd(i) * 0.5), v = uAt(x)
    c.fillStyle = n > 0.4 ? ['#2A3366', '#323B72', '#252D5C'][i % 3] : ['#D9CDB8', '#B9C2BE', '#C9B49E'][i % 3]
    c.fillRect(x - w / 2, y - h, w, h)
    c.fillStyle = 'rgba(20,30,50,.12)'
    c.fillRect(x + w * 0.22, y - h, w * 0.28, h)
    for (let r = 0; r < h / 20 - 1; r++) for (let q = 0; q < 3; q++) {
        const on = (n > 0.1 || v > 3.7) && rnd(i * 31 + r * 5 + q) > 0.4
        c.fillStyle = on ? '#FFD98A' : n > 0.4 ? 'rgba(15,20,55,.5)' : 'rgba(60,85,95,.5)'
        c.fillRect(x - w * 0.38 + q * w * 0.27, y - h + 10 + r * 20, w * 0.17, 10)
    }
}

/** 路旁的風景：村落、高樓、湯煙、開花或變紅的樹 */
function scenery(c: Ctx, near: (x: number) => number, par: number, t: number) {
    const bloom = view.season === 'winter' || view.season === 'spring' ? 'plum' : view.season === 'autumn' ? 'maple' : 'green'
    for (let k = -2; k < view.stops.length * 7 + 6; k++) {
        const x = k * 170 + rnd(k + 2) * 110 - view.cam * par
        if (x < -110 || x > W + 110 || sea(x + view.cam) > 0.1) continue
        const land = view.stops[clamp(Math.floor((x + view.cam) / W), 0, view.stops.length - 1)].land
        const y = near(x) + 26 + rnd(k) * 16
        if (land === 'city') tower(c, x, y + 30, 40 + rnd(k + 1) * 14, k + 40)
        else if (land !== 'mountain' && rnd(k + 5) > 0.42) house(c, x, y, 34 + rnd(k + 1) * 12, k + 40)
        else round(c, x, y + 4, 62 + rnd(k) * 26, rnd(k + 13) > 0.45 ? bloom : 'green')
        if (land === 'onsen' && k % 2 === 0) for (let q = 0; q < 5; q++) {
            const s = (t * 0.35 + q / 5) % 1
            c.fillStyle = `rgba(255,255,255,${0.42 * (1 - s)})`
            c.beginPath()
            c.arc(x + 46 + Math.sin(s * 5 + k) * 10, y - 40 - s * 130, 10 + s * 24, 0, 7)
            c.fill()
        }
    }
}

/** 最前面的草地，字寫在這上面 */
function meadow(c: Ctx, H: number) {
    const gy = (x: number) => track(x + view.cam, H) + 30, step = view.still ? 6 : W
    c.save()
    c.beginPath()
    c.moveTo(0, H)
    for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, gy(x))
    c.lineTo(W + 8, H)
    c.clip()
    for (let x = 0; x < W; x += step) {
        const v = uAt(x), g = c.createLinearGradient(0, H * 0.84, 0, H)
        g.addColorStop(0, col('gr0', v))
        g.addColorStop(0.35, col('gr1', v))
        g.addColorStop(1, col('gr1', v))
        c.fillStyle = g
        c.fillRect(x, H * 0.8, step + 0.5, H * 0.2)
    }
    c.restore()
    for (let k = Math.floor((view.cam - 40) / 17); k * 17 < view.cam + W + 40; k++) {
        const x = k * 17 + rnd(k) * 14 - view.cam, y = gy(x) + 2, h = 7 + rnd(k + 5) * 15
        c.strokeStyle = col(k % 3 ? 'gr0' : 'near', uAt(x))
        c.lineWidth = 3
        c.lineCap = 'round'
        for (const s of [-1, 1]) {
            c.beginPath()
            c.moveTo(x + s * 2, y + 5)
            c.quadraticCurveTo(x + s * 3, y - h * 0.5, x + s * 7, y - h)
            c.stroke()
        }
        if (k % 7 || night(x) >= 0.5) continue
        const fy = y + 16 + rnd(k) * 20
        c.fillStyle = ['#FFF3C4', '#F7B7C5', '#FFFFFF'][Math.abs(k / 7) % 3]
        for (let a = 0; a < 5; a++) {
            c.beginPath()
            c.arc(x + Math.cos(a * 1.257) * 4, fy + Math.sin(a * 1.257) * 4, 3, 0, 7)
            c.fill()
        }
        c.fillStyle = '#E9A530'
        c.beginPath()
        c.arc(x, fy, 2.4, 0, 7)
        c.fill()
    }
}

// ── 車子 ──

/** 每一段路用自己的車，只畫在隧道口外面，看起來就是進隧道換車 */
function vehicles(c: Ctx, x: number, H: number, t: number, team: Traveler[]) {
    view.runs.forEach((r, i) => {
        const l = Math.max(-900, (i ? r.from + PORTAL : -9e6) - view.cam)
        const e = Math.min(W + 900, (i < view.runs.length - 1 ? r.to - PORTAL : 9e6) - view.cam)
        if (e <= l) return
        c.save()
        c.beginPath()
        c.rect(l, 0, e - l, H)
        c.clip()
        if (r.vehicle === 'car') car(c, x - 10, H, t, team)
        else if (r.vehicle === 'bus') bus(c, x - 10, H, t, team)
        else if (r.vehicle === 'walk') team.forEach((o, j) => {
            const px = x + 60 - j * 92, step = view.still ? 0 : Math.abs(Math.sin(t * 5 + j)) * 6
            person(c, px, track(px + view.cam, H) + 14 - step, 0.98, { ...o, up: j === 0 }, t)
        })
        else {
            railcar(c, x - 296, H, false, true)
            railcar(c, x, H, true)
        }
        c.restore()
    })
}

// ── 站上的東西 ──

/** 這張卡左右有沒有隧道，人和椅子才不會站進山裡 */
function room(i: number): [number, number] {
    let lo = 140, hi = W - 140
    for (const x of tunnels()) {
        const q = x - i * W
        if (q > -260 && q < W / 2) lo = Math.max(lo, q + 320)
        else if (q >= W / 2 && q < W + 260) hi = Math.min(hi, q - 310)
    }
    return [lo, hi]
}
function crowd(c: Ctx, st: Stage, i: number, t: number, who: Traveler[], spots: number[], prop?: { x: number; w: number; draw: (x: number, y: number) => void }) {
    const [lo, hi] = room(i), py = platformTop(st.h)
    const ok = (x: number) => x >= lo && x <= hi
    let list = spots
    if (prop && ok(prop.x - prop.w) && ok(prop.x + prop.w)) prop.draw(prop.x, py)
    else if (prop) list = [...spots, prop.x]
    const free = [...list, 380, 480, 590, 680, 760].filter((x, j, a) => ok(x) && !a.slice(0, j).some(y => ok(y) && Math.abs(y - x) < 84))
    who.slice(0, free.length).forEach((o, j) => person(c, free[j], py + 6, 0.98, o, t))
}

function caption(c: Ctx, H: number, lines: string[], p: number, t0 = 0.5) {
    lines.forEach((l, i) => text(c, l, W / 2, H * 0.905 + i * 68 + (lines.length === 1 ? 22 : -6), { s: fitSize(c, l, 940, { s: 46 }), c: '#fff', al: 'center', a: seg(p, t0 + i * 0.2, 0.35) }))
}
/** 說明文字：一行放不下就在標點斷成兩行 */
function twoLines(c: Ctx, s: string): string[] {
    const one = wrap(c, s, 900, { s: 46 })
    if (one.length < 2) return one
    const cuts = [...s.matchAll(/[，、。！？；]/g)].map(m => m.index + 1).filter(i => i < s.length)
    const i = cuts.sort((a, b) => Math.abs(a - s.length / 2) - Math.abs(b - s.length / 2))[0]
    const pair = i ? [s.slice(0, i), s.slice(i).trim()] : []
    return pair.length && pair.every(l => wrap(c, l, 940, { s: 46 }).length === 1) ? pair : wrap(c, s, 900, { s: 46 }, 2)
}

/** 掛在屋頂下的大看板 */
function board(c: Ctx, H: number, top: number, h: number, bg: string, line: string) {
    const x = 130, w = W - 260
    rods(c, [260, W - 260], H * 0.1 + 54, top)
    c.save()
    shadow(c, 'rgba(10,25,40,.35)', 0, 0, 14)
    c.fillStyle = bg
    box(c, x, top, w, h, 14)
    c.fill()
    c.restore()
    c.strokeStyle = line
    c.lineWidth = 4
    box(c, x + 8, top + 8, w - 16, h - 16, 10)
    c.stroke()
    return { x: x + 46, w: w - 92 }
}

function drawStation(c: Ctx, st: Stage, i: number, p: number, t: number) {
    const spec = st.cards[i], { d, h: H } = st, team = travelers(d.travelers.length), T = tall(H)
    if (spec.kind === 'cover') { if (!view.plane) station(c, H, '旅程回顧', team, t); return }
    if (spec.kind === 'spend') { nightCity(c, st, p); return }
    const y = H * 0.1
    platform(c, 30, W - 30, H)
    if (spec.kind === 'stats') {
        roof(c, 60, W - 60, y, H, '這趟旅程', d.dateRange.replace(/\d{4}\//g, ''), LINE[1])
        departures(c, st, p)
        crowd(c, st, i, t, team.map((o, j) => ({ ...o, up: j === 0 })), [520, 630, 770, 410, 700], { x: 250, w: 80, draw: (x, py) => bench(c, x, py) })
        return
    }
    if (spec.kind === 'day') { dayStop(c, st, i, p, t, team); return }
    const heads = { ratings: ['愛店與雷點', ''], summary: ['這趟的小結', ''], awards: ['旅伴獎項', ''], quote: ['旅伴語錄', ''], end: ['下一站', ''] } as const
    roof(c, 60, W - 60, y, H, heads[spec.kind][0], clipChars(d.recap.title || '', 12), LINE[2])
    const top = y + 92, bh = H * (T ? 0.46 : 0.47)
    if (spec.kind === 'ratings') favorites(c, st, p, top, bh)
    else if (spec.kind === 'awards') awards(c, st, p, top, bh)
    else if (spec.kind === 'end') nextStop(c, st, p, top, bh)
    else letter(c, st, spec, p, top, bh)
    crowd(c, st, i, t, team, [430, 540, 650, 760, 320], i % 2 ? { x: 215, w: 80, draw: (x, py) => bench(c, x, py) } : { x: W - 190, w: 40, draw: (x, py) => vend(c, x, py) })
}

/** 翻牌看板：公里、天數、地方、日記 */
function departures(c: Ctx, st: Stage, p: number) {
    const { d, h: H } = st, s = d.recap.stats, top = H * 0.1 + 92, bh = H * (tall(H) ? 0.42 : 0.425), GOLD2 = '#F2C24B', WHITE = '#F6F2E6'
    const { x } = board(c, H, top, bh, '#171D21', '#4E5B62'), right = W - 130
    const big = String(s.km || s.days), unit = s.km ? '公里' : '天'
    text(c, s.km ? '走了' : '玩了', x - 8, top + 66, { s: 40, c: GOLD2 })
    const fh = Math.min(bh * 0.36, 262), room = right - x - 40 - 175, fw = Math.min(fh * 0.68, room / big.length - 10)
    ;[...big].forEach((ch, i) => flap(c, x - 8 + i * (fw + 10), top + 90, fw, fh, ch, seg(p, 0.15 + i * 0.22, 0.6)))
    text(c, unit, x - 8 + big.length * (fw + 10) + 18, top + 90 + fh - 14, { s: 78, w: 900, c: WHITE })
    const rows: Array<[string, number, string]> = []
    if (s.km) rows.push(['天數', s.days, '天'])
    rows.push(['去了', s.stops, '個地方'])
    if (s.diaries) rows.push(['寫了', s.diaries, '篇日記'])
    if (s.photos && rows.length < 3) rows.push(['拍了', s.photos, '張照片'])
    const ry = top + 90 + fh + 26, rh = (bh - (ry - top) - 22) / 3, n = Math.max(2, ...rows.map(r => String(r[1]).length))
    rows.forEach(([a, b, u], i) => {
        const q = ry + (i + (3 - rows.length) / 2) * rh, f = rh - 18, fx = x + 272
        c.strokeStyle = 'rgba(255,255,255,.12)'
        c.lineWidth = 2
        c.beginPath()
        c.moveTo(x - 16, q)
        c.lineTo(right - 30, q)
        c.stroke()
        text(c, a, x - 8, q + rh / 2 + 15, { s: 42, c: GOLD2 })
        ;[...String(b).padStart(n, ' ')].forEach((ch, j) => flap(c, fx + j * (f * 0.72 + 6), q + 9, f * 0.72, f, ch, ch === ' ' ? 0 : seg(p, 0.6 + i * 0.18 + j * 0.1, 0.5)))
        text(c, u, fx + n * (f * 0.72 + 6) + 22, q + rh / 2 + 16, { s: 44, c: WHITE })
    })
}

/** 站名牌的上緣（照片或站名清單下面） */
function signTop(st: Stage, index: number) {
    const H = st.h, s = dayStory(st.d, index), n = s.places.slice(0, 5).length, y = H * 0.1 + 90
    return s.photos.length ? y + H * (tall(H) ? 0.35 : 0.33) + 34 : y + listRow(H, n) * Math.max(2, n) + 36 + 34
}
const listRow = (H: number, n: number) => H * (tall(H) ? 0.078 : 0.072) * (n > 4 ? 0.8 : 1)

function dayStop(c: Ctx, st: Stage, i: number, p: number, t: number, team: Traveler[]) {
    const { d, h: H } = st, index = st.cards[i].day!, s = dayStory(d, index), cc = LINE[index % LINE.length], y = H * 0.1, T = tall(H)
    roof(c, 60, W - 60, y, H, `第 ${s.n} 天`, s.date, cc)
    let below: number
    if (s.photos.length) {
        const w = 800, h = H * (T ? 0.35 : 0.33), px = (W - w) / 2, yy = y + 90
        rods(c, [px + 90, px + w - 90], y + 54, yy - 14)
        poster(c, px, yy, w, h, s.photos[0])
        below = yy + h
        rods(c, [W / 2 - 200, W / 2 + 200], below + 16, below + 32)
    } else {
        const list = s.places.slice(0, 5), rh = listRow(H, list.length)
        const w = 760, px = (W - w) / 2, yy = y + 90, h = rh * Math.max(2, list.length) + 36
        rods(c, [px + 90, px + w - 90], y + 54, yy - 6)
        c.save()
        shadow(c, 'rgba(10,25,40,.32)', 0, 0, 14)
        c.fillStyle = '#24597F'
        box(c, px, yy, w, h, 14)
        c.fill()
        c.restore()
        c.strokeStyle = '#fff'
        c.lineWidth = 4
        box(c, px + 10, yy + 10, w - 20, h - 20, 8)
        c.stroke()
        list.forEach((name, j) => {
            const q = yy + 18 + (j + Math.max(0, 2 - list.length) / 2) * rh + rh / 2, k = out(seg(p, 0.2 + j * 0.13, 0.35))
            if (j < list.length - 1) {
                c.fillStyle = 'rgba(255,255,255,.35)'
                c.fillRect(px + 63, q, 5, rh)
            }
            c.fillStyle = '#fff'
            c.beginPath()
            c.arc(px + 65, q, 14, 0, 7)
            c.fill()
            c.fillStyle = cc
            c.beginPath()
            c.arc(px + 65, q, 8, 0, 7)
            c.fill()
            const o = { s: list.length > 4 ? 44 : 52, c: '#fff' }
            text(c, wrap(c, name, w - 150, o, 1)[0], px + 112 + (1 - k) * 30, q + o.s * 0.37, { ...o, a: k })
        })
        below = yy + h
        rods(c, [W / 2 - 200, W / 2 + 200], below, below + 32)
    }
    const at = s.places.indexOf(s.place)
    sign(c, W / 2, signTop(st, index), 620, s.place, s.places[at - 1] || '', s.places[at + 1] || '', cc)
    // 開車、搭巴士那天有人已經在車上了；走路那天大家都在路上
    const riding = view.stops[i].vehicle === 'car' ? 2 : view.stops[i].vehicle === 'bus' ? 4 : view.stops[i].vehicle === 'walk' ? 9 : 0
    const who = team.length > riding ? team.slice(riding) : []
    if (index % 3 === 0) crowd(c, st, i, t, who, [330, 700, 800, 430, 600], { x: 190, w: 40, draw: (x, py) => vend(c, x, py) })
    else if (index % 3 === 1) crowd(c, st, i, t, who, [270, 370, 640, 480, 560], { x: 830, w: 80, draw: (x, py) => bench(c, x, py) })
    else crowd(c, st, i, t, who.map((o, j) => ({ ...o, up: j === 0 })), [340, 450, 640, 740, 550])
}

function favorites(c: Ctx, st: Stage, p: number, top: number, bh: number) {
    const { d, h: H } = st, bad = d.recap.letdowns[0], list = d.recap.favorites.slice(0, 3)
    const { x, w } = board(c, H, top, bh, CREAM, '#5E3A33')
    text(c, '大家最愛', x, top + 98, { s: 66, w: 400, f: MARKER, c: LINE[0] })
    const y0 = top + 130, room = bh - 130 - (bad ? 120 : 36), rh = room / 3
    list.forEach((s, i) => {
        const y = y0 + (i + (3 - list.length) / 2) * rh, k = seg(p, 0.3 + i * 0.2, 0.3), name = clipChars(s.title, 14)
        c.save()
        c.globalAlpha = k
        c.fillStyle = LINE[i]
        c.beginPath()
        c.arc(x + 40, y + rh / 2, 38, 0, 7)
        c.fill()
        text(c, i + 1, x + 40, y + rh / 2 + 21, { s: 60, w: 800, f: NUM, c: '#fff', al: 'center' })
        text(c, name, x + 108, y + rh / 2 + 4, { s: fitSize(c, name, w - 116, { s: 52, w: 900 }), w: 900, c: INK })
        text(c, wrap(c, `${s.upBy.join('、')} 說讚`, w - 116, { s: 32, w: 500 }, 1)[0], x + 108, y + rh / 2 + 50, { s: 32, w: 500, c: '#4B5F68' })
        c.restore()
    })
    if (!bad) return
    c.fillStyle = '#E9DCC0'
    c.fillRect(138, top + bh - 104, W - 276, 90)
    text(c, '踩雷', x, top + bh - 44, { s: 40, w: 900, c: LINE[0] })
    text(c, wrap(c, bad.title, w - 120, { s: 40 }, 1)[0], x + 110, top + bh - 44, { s: 40, c: INK })
}

function awards(c: Ctx, st: Stage, p: number, top: number, bh: number) {
    const { d, h: H } = st, list = (d.text?.awards || []).slice(0, 3), rh = (bh - 60) / 3
    const { x, w } = board(c, H, top, bh, CREAM, '#5E3A33')
    list.forEach((a, i) => {
        const y = top + 30 + (i + (3 - list.length) / 2) * rh, k = seg(p, 0.3 + i * 0.3, 0.35)
        c.save()
        c.globalAlpha = k
        const tag = clipChars(a.name, 10)
        text(c, tag, x + 4, y + 52, { s: 38, w: 700, c: LINE[i] })
        const r = fitLines(c, a.award, w, [68, 58, 50], 1, { f: MARKER, w: 400 })
        text(c, r.lines[0], x, y + 52 + r.s * 1.2, { s: r.s, f: MARKER, w: 400, c: INK })
        if (i < list.length - 1) {
            c.fillStyle = 'rgba(94,58,51,.25)'
            c.fillRect(x, y + rh - 4, w, 3)
        }
        c.restore()
    })
}

/** 小結、語錄：看板上寫一段話 */
function letter(c: Ctx, st: Stage, spec: CardSpec, p: number, top: number, bh: number) {
    const { d, h: H } = st, q = spec.kind === 'quote' ? visibleQuotes(d.recap, d).find(x => x.uid === spec.uid) : null
    const body = q ? clipChars(q.text, 80) : clipSentences(d.text?.summary || '', 80), signed = q ? q.name : people(d)
    const { x, w } = board(c, H, top, bh, CREAM, '#5E3A33')
    text(c, '「', x - 84, top + 132, { s: 150, w: 400, f: MARKER, c: LINE[0] })
    const r = fitLines(c, body, w, [58, 50, 44], tall(H) ? 7 : 5, {}), lh = r.s * 1.5
    const y0 = top + 132 + (bh - 132 - 90 - r.lines.length * lh) * 0.35 + r.s
    r.lines.forEach((l, i) => text(c, l, x, y0 + i * lh, { s: r.s, c: INK, a: seg(p, 0.3 + (i * 1.1) / r.lines.length, 0.4) }))
    if (signed) text(c, `— ${signed}`, W - x, top + bh - 46, { s: 36, w: 500, c: '#4B5F68', al: 'right', a: seg(p, 1.4, 0.3) })
}

/** 最後一張：看板上貼 QR Code */
function nextStop(c: Ctx, st: Stage, p: number, top: number, bh: number) {
    const { d, h: H } = st, qr = d.qr
    board(c, H, top, bh, CREAM, '#5E3A33')
    text(c, '下一站，換你出發', W / 2, top + 112, { s: 78, w: 400, f: MARKER, c: LINE[0], al: 'center', a: seg(p, 0.2, 0.3) })
    const size = Math.min(600, bh - 230), y = top + 140
    if (!qr) return
    c.save()
    c.globalAlpha = seg(p, 0.5, 0.3)
    c.fillStyle = '#FFFFFF'
    box(c, W / 2 - size / 2, y, size, size, 10)
    c.fill()
    drawQr(c, qr, W / 2 - size / 2, y, size, INK)
    c.restore()
    text(c, qr.host, W / 2, y + size + 50, { s: 32, w: 600, c: '#4B5F68', al: 'center', a: seg(p, 0.8, 0.3) })
}

/** 花費：晚上的城市，大樓的高度就是花費的比例 */
function nightCity(c: Ctx, st: Stage, p: number) {
    const { d, h: H } = st, T = tall(H), s = d.recap.spend, cats = topSpend(d.recap), total = d.money(s.total), y = H * (T ? 0.1 : 0.075), by = H * 0.79
    text(c, '這趟花了', W / 2, y + 40, { s: 52, w: 400, f: MARKER, c: GOLD, al: 'center' })
    text(c, d.money(s.total * out(seg(p, 0.2, 0.9))), W / 2, y + 230, { s: fitSize(c, total, W - 150, { s: 214, w: 800, f: NUM }), w: 800, f: NUM, c: '#fff', al: 'center' })
    for (let i = 0; i < 13; i++) {
        const x = i * 88 - 20, h = H * (0.1 + 0.13 * rnd(i + 21))
        c.fillStyle = '#1E2960'
        c.fillRect(x, by - h, 80, h)
        c.fillStyle = 'rgba(255,217,138,.28)'
        for (let r = 0; r < h / 22 - 1; r++) for (let q = 0; q < 4; q++) if (rnd(i * 31 + r * 5 + q) > 0.66) c.fillRect(x + 10 + q * 17, by - h + 12 + r * 22, 8, 10)
    }
    const max = Math.max(1, ...cats.map(x => x.pct)), x0 = W / 2 - (cats.length * 241 - 39) / 2
    const SIDES = [['#D9614F', '#B24239'], ['#3F86B8', '#2B648F'], ['#E2A03C', '#B97B22'], ['#7A8BB0', '#5A6A90']]
    cats.forEach((cat, i) => {
        const w = 202, x = x0 + i * 241, full = (H * (T ? 0.4 : 0.385) * cat.pct) / max + 52, k = out(seg(p, 0.35 + i * 0.12, 0.65)), h = full * k, A = SIDES[i]
        if (h < 4) return
        c.save()
        c.beginPath()
        c.rect(x - 30, by - h - 70, w + 60, h + 70)
        c.clip()
        c.translate(0, full - h)
        building(c, x, by, w, full, A, i)
        c.restore()
        text(c, `${cat.pct}%`, x + w / 2, by - h - [92, 56, 56, 34][i], { s: 70, w: 800, f: NUM, c: '#fff', al: 'center', a: k })
    })
}
function building(c: Ctx, x: number, by: number, w: number, full: number, [face, side]: string[], i: number) {
    const ty = by - full
    c.fillStyle = 'rgba(8,12,40,.35)'
    c.fillRect(x + w, ty + 16, 16, full)
    c.fillStyle = face
    c.fillRect(x, ty, w, full)
    c.fillStyle = side
    c.fillRect(x + w * 0.72, ty, w * 0.28, full)
    c.fillStyle = 'rgba(255,255,255,.22)'
    c.fillRect(x - 6, ty - 6, w + 12, 10)
    c.fillStyle = side
    if (i === 0) {
        c.fillRect(x + 30, ty - 34, 56, 28)
        c.fillStyle = '#C9D2E6'
        c.fillRect(x + 138, ty - 58, 5, 52)
        c.fillStyle = '#FF6A5A'
        c.beginPath()
        c.arc(x + 140, ty - 60, 6, 0, 7)
        c.fill()
    } else if (i === 1) {
        c.beginPath()
        c.moveTo(x + 44, ty - 6)
        c.lineTo(x + 50, ty - 42)
        c.lineTo(x + 100, ty - 42)
        c.lineTo(x + 106, ty - 6)
        c.fill()
    } else if (i === 2) {
        c.fillRect(x + 20, ty - 24, 40, 18)
        c.fillRect(x + 120, ty - 30, 50, 24)
    }
    for (let r = 0; r * 40 < full - 84; r++) for (let q = 0; q < 5; q++) {
        const on = rnd(i * 50 + r * 7 + q) > 0.34
        c.fillStyle = on ? (rnd(i + r * 3 + q) > 0.5 ? '#FFE6A3' : '#FFCF78') : 'rgba(20,28,70,.42)'
        c.fillRect(x + 17 + q * 35, ty + 22 + r * 40, 24, 25)
        if (!on) continue
        c.fillStyle = 'rgba(150,90,30,.28)'
        c.fillRect(x + 28 + q * 35, ty + 22 + r * 40, 2, 25)
    }
    // 一樓的店面和遮陽棚
    c.fillStyle = '#182049'
    c.fillRect(x, by - 46, w, 46)
    c.fillStyle = '#FFDB8F'
    c.fillRect(x + 12, by - 38, w - 24, 38)
    c.fillStyle = 'rgba(90,55,30,.55)'
    for (let q = 1; q < 4; q++) c.fillRect(x + 12 + (q * (w - 24)) / 4, by - 38, 3, 38)
    for (let q = 0; q < 8; q++) {
        c.fillStyle = q % 2 ? '#fff' : face
        c.beginPath()
        c.moveTo(x + (q * w) / 8, by - 52)
        c.lineTo(x + ((q + 1) * w) / 8, by - 52)
        c.lineTo(x + ((q + 1) * w) / 8, by - 34)
        c.arc(x + ((q + 0.5) * w) / 8, by - 34, w / 16, 0, Math.PI)
        c.fill()
    }
}

/** 草地上的說明文字 */
function captions(c: Ctx, st: Stage, i: number, p: number) {
    const { d, h: H } = st, spec = st.cards[i]
    if (spec.kind === 'cover') caption(c, H, [d.dateRange || `${d.recap.stats.days} 天`, people(d)].filter(Boolean), p, 0.6)
    else if (spec.kind === 'stats') {
        const names = [...new Set(d.recap.stats.transportTypes.map(x => TRANSPORT_NAMES[x]))]
        caption(c, H, names.length ? twoLines(c, `一路搭過${names.slice(0, 5).join('、')}`.replace('搭過走路', '靠走路')) : [clipChars(d.recap.title || '', 18)], p)
    } else if (spec.kind === 'day') {
        const s = dayStory(d, spec.day!), more = s.photos.length ? s.places.filter(x => x !== s.place).slice(0, 3).join('、') : ''
        const words = s.quote || more
        if (words) caption(c, H, twoLines(c, words), p)
    } else if (spec.kind === 'end') caption(c, H, ['這趟用 Easy Trip 排的'], p)
    else if (spec.kind === 'spend') {
        const cats = topSpend(d.recap), x0 = W / 2 - (cats.length * 241 - 39) / 2, y = H * 0.9
        cats.forEach((cat, j) => text(c, clipChars(cat.name, 5), x0 + j * 241 + 101, y, { s: 42, c: '#fff', al: 'center' }))
        text(c, d.travelers.length > 1 ? `每人 ${d.money(d.recap.spend.perPerson)}` : `每天 ${d.money(d.recap.spend.perDay)}`, W / 2, y + 76, { s: 44, c: GOLD, al: 'center' })
    }
}

/** 封面的大標題 */
function title(c: Ctx, st: Stage, p: number) {
    const H = st.h, T = tall(H), lines = splitTitle(coverTitle(st.d))
    const z = Math.min(...lines.map(l => fitSize(c, l, W - 130, { s: T ? 236 : 212, w: 400, f: MARKER, ls: 6 })))
    const y = H * (T ? 0.15 : 0.135) + (T ? 118 : 106)
    lines.forEach((l, i) => {
        const k = out(seg(p, 0.05 + i * 0.15, 0.6))
        text(c, l, W / 2, y + i * z * 1.13 + (1 - k) * 50 + (T ? 236 - z : 212 - z) * 0.1, { s: z, w: 400, f: MARKER, c: CREAM, al: 'center', a: k, ls: 6 })
    })
}

function plane(c: Ctx, H: number, t: number, team: Traveler[]) {
    const e = view.still ? 1 : out(seg(t, 0, 1.6)), q = clamp(view.u / 0.6)
    const x = (view.still ? W * 0.53 : lerp(-520, W * 0.53, e)) + q * 1500 - (view.still ? view.cam : 0)
    const y = H * (tall(H) ? 0.545 : 0.555) + (view.still ? 0 : Math.sin(t * 1.7) * 5) - q * q * 120
    c.fillStyle = 'rgba(248,240,223,.55)'
    for (const [o, h] of [[14, 7], [40, 4]]) {
        c.beginPath()
        c.moveTo(x - 1100, y + o + 66)
        c.lineTo(x - 400, y + o + 10)
        c.lineTo(x - 400, y + o + 10 + h)
        c.lineTo(x - 1100, y + o + 66 + h * 0.3)
        c.fill()
    }
    airliner(c, x, y, 1.06, -0.075, team)
}

/** AI 畫的景點：站在月台後面 */
function landmarks(c: Ctx, st: Stage) {
    st.cards.forEach((s, i) => {
        const lm = s.kind === 'day' ? landmarkOf(st.d, s.day!) : undefined
        if (!lm) return
        const x = (i + 0.5) * W - view.cam
        if (x < -W / 2 || x > W * 1.5) return
        // 站名牌和月台中間的空位
        const y = platformTop(st.h) + 6, size = Math.min(st.h * 0.2, y - signTop(st, s.day!) - 172)
        c.save()
        c.translate(x - size / 2, y - size)
        c.scale(size / 200, size / 200)
        drawLandmark(c, lm.shapes)
        c.restore()
    })
}

function draw(c: Ctx, st: Stage, t: number, progress: (i: number) => number) {
    const H = st.h, team = travelers(st.d.travelers.length)
    const from = Math.max(0, Math.floor(view.u)), to = Math.min(st.cards.length - 1, Math.ceil(view.u))
    const each = (fn: (i: number) => void) => {
        for (let i = from; i <= to; i++) {
            c.save()
            c.translate(i * W - view.cam, 0)
            fn(i)
            c.restore()
        }
    }
    sky(c, H, t)
    farMt(c, H, view.still ? 1 : 0.3)
    seaside(c, st, H, t)
    hill(c, H, view.still ? 1 : 0.55, 'mid', H * 0.735, H * 0.15, 1.3, 250, { gap: 22, skip: 0.35, s: 19, k: 'mid' })
    const par = view.still ? 1 : 0.78
    const near = hill(c, H, par, 'near', H * 0.775, H * 0.1, 4.1, 310, { gap: 58, skip: 0.45, s: 36, k: 'near2' })
    scenery(c, near, par, t)
    ground(c, H)
    // 雪下在看板和照片後面，才不會像沾到灰塵
    if (view.snow) for (let k = 0; k < 40; k++) {
        const x = rnd(k + Math.floor(view.still ? view.u * 40 : 0)) * W + Math.sin(t + k) * 20, y = (rnd(k + 40) * H * 0.7 + t * 38 * (0.6 + rnd(k))) % (H * 0.74)
        if (night(clamp(x, 0, W)) > 0.4) continue
        c.fillStyle = `rgba(255,255,255,${0.5 + 0.4 * rnd(k)})`
        c.beginPath()
        c.arc(x, y, 2 + rnd(k + 3) * 3.2, 0, 7)
        c.fill()
    }
    landmarks(c, st)
    each(i => drawStation(c, st, i, progress(i), t))
    way(c, H)
    tunnels().forEach(x => tunnel(c, x, H))
    vehicles(c, view.still ? (view.plane && !view.u ? 640 : 620) : lerp(540, 600, clamp(t / (st.sec * st.cards.length))), H, t, team)
    meadow(c, H)
    openSea(c, H, t)
    each(i => {
        captions(c, st, i, progress(i))
        if (st.cards[i].kind === 'cover') title(c, st, progress(i))
    })
    if (view.plane && view.u < 0.75) plane(c, H, t, team)
    // 舊旅行海報的感覺：整張泛黃一點、加紙的顆粒
    c.save()
    c.globalCompositeOperation = 'multiply'
    c.fillStyle = '#FBF4E4'
    c.fillRect(0, 0, W, H)
    c.restore()
    fiber(c, 0, 0, W, H, 0.13)
    grain(c, 0, 0, W, H, 1)
}

export function drawRailCard(c: Ctx, st: Stage, i: number) {
    setView(st, i, true)
    draw(c, st, 1.2, () => DONE)
}

export function drawRailFrame(c: Ctx, st: Stage, t: number) {
    const n = st.cards.length, i = Math.min(n - 1, Math.floor(t / st.sec)), lp = t - i * st.sec, go = Math.min(1.5, st.sec * 0.4)
    setView(st, i + (i < n - 1 ? inout(seg(lp, st.sec - go, go)) : 0), false)
    const pace = 3 / st.sec
    draw(c, st, t, j => (j < i ? DONE : (t - j * st.sec + (j ? 0.45 : 0)) * pace))
}
