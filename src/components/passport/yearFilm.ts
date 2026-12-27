/**
 * 年度回顧的動畫：同一批「桌上拼貼」的東西一件一件落到桌上，換幕是鏡頭往右移。1080×1920。
 * 紙張、照片、貼紙先各畫成一張小圖，播放時只移動小圖，手機才跟得上；數字、長條、飛機每一格現畫。
 * App 裡播放和做成影片用同一個 draw(c, t)。時間安排在 utils/yearFilmPlan.ts
 */
import { stickerBox } from '../../utils/badge'
import { clipChars } from '../../utils/recapCards'
import { filmPlan, legSec, PAN, stopsOf } from '../../utils/yearFilmPlan'
import { isIn } from '../../utils/yearMap'
import type { YearCard } from '../../utils/yearRecap'
import { BLUE, curl, INK, light, mat, PEN, penLine, print, rect, shape, squig, sticky, tape, torn, write } from '../recap/styles/collageParts'
import { at, back, box, clamp, fitSize, HAND, inout, lerp, measure, newCanvas, out, rnd, seg, shadow, text, W, wrap, type Ctx, type Pt } from '../recap/styles/kit'
import { badge, cityBadges, loadGlobe, paintMap, PEN_HAND, person, placePins, TRIP_COLORS, yearTitle, type YearArt } from './yearDraw'

export const FILM_H = 1920
const H = FILM_H, MAP_W = 920, MAP_H = 1090
const NAVY = '#2F5D8A', RED = '#D9553F', GREEN = '#3E6B45', GREY = '#4B5A63'

type Paint = (c: Ctx) => void
/** 這一幕開始後第 p 秒的樣子 */
type Frame = (c: Ctx, p: number) => void
/** 先畫好的小圖，(0, 0) 是中心 */
type Sprite = (c: Ctx) => void
type Bake = (w: number, h: number, paint: Paint, zoom?: number) => Sprite

export interface YearFilm {
    seconds: number
    /** 先把每一幕的小圖畫好；不叫也行，畫到那一幕才做 */
    prepare(): Promise<void>
    draw(c: Ctx, t: number): void
    destroy(): void
}

/** 落到桌上：從大到小、帶一點轉 */
function fall(c: Ctx, p: number, t0: number, x: number, y: number, rot: number, fn: Paint) {
    const k = seg(p, t0, 0.42)
    if (!k) return
    const e = out(k)
    at(c, x, y - (1 - e) * 90, rot + (1 - e) * 0.16, lerp(1.35, 1, e), () => { c.globalAlpha *= clamp(k * 3); fn(c) })
}
/** 啪一下貼上去，貼好之後輕輕晃 */
function pop(c: Ctx, p: number, t0: number, x: number, y: number, rot: number, fn: Paint) {
    const k = seg(p, t0, 0.34)
    if (k) at(c, x, y, rot + Math.sin((p - t0) * 2.6) * 0.022 * k, Math.max(0.01, back(k)), () => fn(c))
}
/** 從 0 跳到 n */
const roll = (n: number, k: number) => { const v = n * out(k); return Number.isInteger(n) ? Math.round(v).toLocaleString() : v.toFixed(1) }

export async function makeYearFilm(a: YearArt, o: { scale: number; money: boolean }): Promise<YearFilm> {
    const { r } = a
    // 影片是直的，地圖重新框一次
    const globe = await loadGlobe(r, MAP_W / MAP_H).catch(() => null)
    const stops = globe ? stopsOf(r, p => globe.ids.find(id => isIn(p, globe.world[id])) || '') : []
    const plan = filmPlan(r, stops.length)
    const word = r.live ? '今年' : `${r.year} 年`

    // ---- 阿琵：腳在 (x, y)，hop 是一跳的進度，落地會壓扁一下 ----
    function apei(c: Ctx, x: number, y: number, h: number, p: number, hop = -1, maxW = 620) {
        if (!a.doll) return
        const s = Math.min(h / a.doll.h, maxW / a.doll.w), w = a.doll.w * s, hh = a.doll.h * s
        const air = hop >= 0 && hop <= 1 ? Math.sin(hop * Math.PI) : 0, land = hop > 1 ? Math.max(0, 1 - (hop - 1) * 3) : 0, breathe = Math.sin(p * 3) * 0.012
        const sy = 1 + air * 0.07 - land * 0.13 + breathe, sx = 1 - air * 0.05 + land * 0.1 - breathe
        c.save()
        c.translate(x, y)
        c.fillStyle = `rgba(2,22,20,${0.3 - air * 0.16})`
        c.beginPath()
        c.ellipse(0, 0, w * 0.3 * (1 - air * 0.3), 14, 0, 0, 7)
        c.fill()
        c.translate(0, -air * h * 0.42)
        c.rotate(Math.sin(p * 2.1) * 0.02)
        c.scale(sx, sy)
        c.drawImage(a.doll.im, -w / 2, -hh, w, hh)
        c.restore()
    }
    /** 紙屑從上面飄下來 */
    function confetti(c: Ctx, p: number, t0: number) {
        const q = p - t0
        if (q <= 0) return
        for (let i = 0; i < 46; i++) {
            const y = -80 - rnd(i) * 700 + q * (330 + rnd(i + 50) * 260)
            if (y > H + 40) continue
            at(c, rnd(i + 9) * W + Math.sin(q * 2 + i) * 46, y, q * (1 + rnd(i + 3) * 3) + i, 1, () => {
                c.fillStyle = ['#F6D568', '#EDA9BA', '#A9D3E0', '#BFD9A8', '#FCFAF3'][i % 5]
                c.fillRect(-13, -8 * Math.abs(Math.cos(q * 3 + i)) - 2, 26, 16 * Math.abs(Math.cos(q * 3 + i)) + 4)
            })
        }
    }

    const heading = (bake: Bake, title: string, seed: number, w = 900): Sprite => bake(w, 190, c => {
        torn(c, -w / 2, -95, w, 190, '#fff', seed, 1)
        text(c, title, 0, 32, { ...PEN_HAND, s: fitSize(c, title, w - 100, { s: 92, f: HAND }), al: 'center' })
    })
    const paper = (bake: Bake, w: number, h: number): Sprite => bake(w, h, c => {
        curl(c, -w / 2, -h / 2, w, h)
        shape(c, rect(c, -w / 2, -h / 2, w, h), [-w / 2, -h / 2, w, h], '#FCFAF3', 1, { fa: 0.35 })
    })
    const note = (bake: Bake, w: number, h: number, col: string): Sprite => bake(w, h, c => sticky(c, w, h, col, 1))
    const sticker = (bake: Bake, id: string, w: number): Sprite => { const v = stickerBox(id); return bake(w, w * v[3] / v[2], c => badge(c, a, id, 0, 0, 0, w)) }
    const tapeOf = (bake: Bake, w: number, col: string, kind: Parameters<typeof tape>[6], alt: string): Sprite => bake(w + 16, 70, c => tape(c, 0, 0, 0, w, col, kind, alt))
    /** 標籤＋滾動的數字＋單位 */
    function counter(c: Ctx, n: number, unit: string, x: number, y: number, k: number, s: number, col: string, max: number) {
        const us = Math.min(s * 0.42, 84), uw = measure(c, unit, { f: HAND, s: us }), full = Number.isInteger(n) ? n.toLocaleString() : n.toFixed(1)
        const size = fitSize(c, full, max - uw - 18, { f: HAND, s }), w = measure(c, full, { f: HAND, s: size })
        text(c, roll(n, k), x, y, { f: HAND, s: size, c: col })
        text(c, unit, x + w + 18, y, { ...PEN_HAND, s: us })
    }

    const SCENES: Record<YearCard, (bake: Bake) => Frame> = {
        cover(bake) {
            const ph = a.photos.slice(0, 3), title = yearTitle(r)
            const prints = ph.map((im, i) => { const [w, h] = ph.length === 1 ? [820, 700] : i === 2 ? [560, 420] : [560, 470]; return bake(w + 52, h + 52, c => print(c, im, w, h, 1)) })
            const spots: [number, number, number][] = ph.length === 1 ? [[540, 560, -0.03]] : [[340, 400, -0.1], [745, 520, 0.08], [400, 800, 0.03]]
            const tapes = [tapeOf(bake, 230, '#EDA9BA', 'leaf', '#FFF1F3'), tapeOf(bake, 210, '#F0C24B', 'stripe', '#FFF3C9')]
            const stick = ph.length ? [] : a.badges.slice(0, 6).map(b => sticker(bake, b.id, 270))
            const strip = bake(980, 340, c => torn(c, -490, -170, 980, 340, '#fff', 3, 1))
            return (c, p) => {
                prints.forEach((s, i) => fall(c, p, i * 0.25, ...spots[i], s))
                if (ph.length) tapes.forEach((s, i) => pop(c, p, 0.75 + i * 0.12, i ? 900 : 130, i ? 260 : 185, i ? 0.5 : -0.5, s))
                stick.forEach((s, i) => pop(c, p, i * 0.15, stick.length < 3 ? 540 + (i - (stick.length - 1) / 2) * 360 : 240 + (i % 3) * 300, (stick.length < 4 ? 500 : 360) + Math.floor(i / 3) * 330, i % 2 ? 0.1 : -0.1, s))
                // 阿琵三步跳進來
                const q = clamp((p - 0.6) / 1.35), step = q * 3
                if (p > 0.6) apei(c, lerp(-260, 560, q), 1420, 560, p, q < 1 ? step % 1 : 1 + (p - 1.95))
                fall(c, p, 1.25, 540, 1555, -0.014, strip)
                at(c, 540, 1555, -0.014, 1, () => {
                    write(c, title, 0, -5, seg(p, 1.6, 0.8), { ...PEN_HAND, s: fitSize(c, title, 860, { s: 116, f: HAND }), al: 'center' })
                    write(c, `出門 ${r.totals.trips} 趟，一共 ${r.totals.days} 天`, 0, 105, seg(p, 2.2, 0.7), { ...PEN_HAND, s: 70, c: GREY, al: 'center' })
                })
            }
        },
        months(bake) {
            const X = (i: number) => 200 + (i % 4) * 227, Y = (i: number) => 440 + Math.floor(i / 4) * 262
            const sheet = bake(980, 1010, c => {
                torn(c, -490, -505, 980, 1010, '#fff', 5, 1)
                text(c, '每個月都在哪', -430, -385, { ...PEN_HAND, s: 88 })
                for (let i = 0; i < 12; i++) {
                    c.fillStyle = '#EFEAD8'
                    box(c, X(i) - 540 - 104, Y(i) - 640 - 118, 208, 236, 18)
                    c.fill()
                    text(c, `${i + 1} 月`, X(i) - 540, Y(i) - 640 - 60, { f: HAND, s: 46, c: '#6B665D', al: 'center' })
                }
            })
            const went = r.months.flatMap((m, i) => (m.days ? [{ ...m, i }] : [])), gap = Math.min(0.4, 1.7 / went.length)
            const cells = went.map(m => bake(208, 236, c => {
                c.fillStyle = TRIP_COLORS[m.trip % TRIP_COLORS.length]
                box(c, -104, -118, 208, 236, 18)
                c.fill()
                text(c, `${m.i + 1} 月`, 0, -60, { f: HAND, s: 46, c: '#fff', al: 'center' })
                const n = clipChars(m.place, 6)
                text(c, n, 0, 22, { f: HAND, s: fitSize(c, n, 186, { s: 62, f: HAND }), c: '#fff', al: 'center' })
                text(c, `${m.days} 天`, 0, 90, { f: HAND, s: 48, c: '#fff', al: 'center' })
            }))
            const notes = [note(bake, 450, 370, '#F6D568'), note(bake, 450, 370, '#F3B6C2')], two = r.totals.km > 0
            return (c, p) => {
                fall(c, p, 0, 540, 640, 0.004, sheet)
                cells.forEach((s, i) => pop(c, p, 0.5 + i * gap, X(went[i].i), Y(went[i].i), 0, s))
                // 阿琵從一格跳到下一格
                const u = clamp((p - 0.5) / gap, 0, went.length - 1), i = Math.floor(u), f = u - i, m = went[i].i, n = went[Math.min(i + 1, went.length - 1)].i
                const off = seg(p, 0.5 + went.length * gap + 0.35, 0.8)
                // 走完就跳出畫面，才不會擋住字
                if (off > 0) apei(c, lerp(X(m) + 66, 1240, off), lerp(Y(m) + 118, 1200, off), 150, p, (off * 2) % 1)
                else if (p > 0.5) apei(c, lerp(X(m), X(n), inout(f)) + 66, lerp(Y(m), Y(n), inout(f)) + 118, 150, p, f > 0 && f < 1 ? f : 2)
                const card = (x: number, rot: number, t0: number, s: Sprite, head: string, v: number, unit: string, col: string) => fall(c, p, t0, x, 1430, rot, () => {
                    s(c)
                    text(c, head, -185, -95, { ...PEN_HAND, s: 56 })
                    const t = v.toLocaleString(), size = fitSize(c, t, 380, { s: 170, f: HAND })
                    text(c, roll(v, seg(p, t0 + 0.2, 1)), 0, 65, { f: HAND, s: size, c: col, al: 'center' })
                    text(c, unit, 190, 145, { ...PEN_HAND, s: 50, al: 'right' })
                })
                card(two ? 290 : 540, -0.05, 1.7, notes[0], '去了', r.totals.spots, '個地方', PEN)
                if (two) card(790, 0.04, 1.95, notes[1], '一路走了', r.totals.km, '公里（直線）', '#8E2747')
            }
        },
        map(bake) {
            const foot = [r.countries.length ? `${r.countries.length} 個國家` : '', r.cities.length ? `${r.cities.length} 座城市` : ''].filter(Boolean).join('，')
            const names = clipChars((r.cities.length ? r.cities : r.countries).join('、'), 26)
            const strip = bake(920, 260, c => torn(c, -460, -130, 920, 260, '#fff', 8, 1))
            const line = (c: Ctx, p: number, t0: number) => {
                fall(c, p, t0, 540, 1560, -0.014, strip)
                at(c, 540, 1560, -0.014, 1, () => {
                    write(c, foot, 0, 0, seg(p, t0 + 0.3, 0.6), { ...PEN_HAND, s: fitSize(c, foot, 800, { s: 86, f: HAND }), al: 'center' })
                    write(c, names, 0, 76, seg(p, t0 + 0.7, 0.7), { ...PEN_HAND, s: fitSize(c, names, 820, { s: 52, f: HAND }), c: GREY, al: 'center' })
                })
            }
            if (!globe) {
                const sheet = paper(bake, 920, 1090), list = (r.cities.length ? r.cities : r.countries).slice(0, 9)
                return (c, p) => {
                    fall(c, p, 0, 540, 800, -0.014, sheet)
                    at(c, 540, 800, -0.014, 1, () => {
                        write(c, '去過的城市', -390, -400, seg(p, 0.3, 0.5), { s: 92, f: HAND, c: PEN })
                        list.forEach((n, i) => write(c, clipChars(n, 11), -390, -270 + i * 100, seg(p, 0.7 + i * 0.18, 0.4), { ...PEN_HAND, s: 66 }))
                    })
                    line(c, p, 1.6)
                }
            }
            const frame = bake(MAP_W + 52, MAP_H + 52, c => {
                const w = MAP_W + 52, h = MAP_H + 52
                curl(c, -w / 2, -h / 2, w, h)
                shape(c, rect(c, -w / 2, -h / 2, w, h), [-w / 2, -h / 2, w, h], '#FCFCFA', 1, { fa: 0.35 })
            })
            // 鏡頭會拉近，底圖畫大一點才不會糊
            const ZOOM = 1.7
            let xy: (lat: number, lng: number) => Pt = () => [0, 0]
            const land = bake(MAP_W, MAP_H, c => { xy = paintMap(c, globe, a.maps, { w: MAP_W, h: MAP_H, only: 'land' }) }, ZOOM)
            const lit = new Map(globe.ids.map(id => [id, bake(MAP_W, MAP_H, c => { paintMap(c, globe, a.maps, { w: MAP_W, h: MAP_H, only: id }) }, ZOOM)]))
            const pts = stops.map(s => xy(s.lat, s.lng)), leg = legSec(stops.length), T0 = 0.8, end = T0 + stops.length * leg
            // 第一站從畫面左下角外面飛進來
            const from = (i: number): Pt => (i ? pts[i - 1] : [clamp(pts[0][0] - 420, -MAP_W, MAP_W), pts[0][1] + 380])
            const arc = (i: number, t: number): Pt => {
                const f = from(i), g = pts[i], far = Math.hypot(g[0] - f[0], g[1] - f[1]), mx = (f[0] + g[0]) / 2, my = (f[1] + g[1]) / 2 - far * 0.3
                return [(1 - t) ** 2 * f[0] + 2 * t * (1 - t) * mx + t * t * g[0], (1 - t) ** 2 * f[1] + 2 * t * (1 - t) * my + t * t * g[1]]
            }
            const flown = (i: number, p: number) => inout(clamp((p - T0 - i * leg) / (leg * 0.8)))
            const landed = (id: string) => { const i = stops.findIndex(s => s.country === id); return i < 0 ? 0.4 : T0 + i * leg + leg * 0.72 }
            const pins = placePins(a, xy, MAP_W, MAP_H).map((q, i) => ({ ...q, rot: [-0.09, 0.08, 0.06, -0.07][i % 4], s: sticker(bake, q.id, 190) }))
            const strap = tapeOf(bake, 300, '#8CC5D6', 'dot', '#F2FCFF')
            return (c, p) => {
                fall(c, p, 0, 540, 800, 0.01, () => {
                    frame(c)
                    c.save()
                    rect(c, -MAP_W / 2, -MAP_H / 2, MAP_W, MAP_H)()
                    c.clip()
                    // 鏡頭跟著飛機走，飛完再拉遠看全部
                    const now = clamp(Math.floor((p - T0) / leg), 0, Math.max(0, stops.length - 1)), wide = stops.length ? inout(clamp((p - end) / 0.8)) : 1
                    const near = stops.length ? lerp(1, 1.6, inout(clamp((p - 0.35) / 0.8))) : 1, z = lerp(near, 1, wide)
                    const eye = stops.length ? arc(now, flown(now, p)) : [0, 0], lim = (v: number, size: number) => clamp(v, -(size - size / z) / 2, (size - size / z) / 2)
                    c.scale(z, z)
                    c.translate(-lim(eye[0], MAP_W), -lim(eye[1], MAP_H))
                    land(c)
                    for (const [id, s] of lit) {
                        const k = seg(p, landed(id), 0.35)
                        if (k) { c.save(); c.globalAlpha *= k; s(c); c.restore() }
                    }
                    c.lineWidth = 6 / z
                    c.strokeStyle = PEN
                    stops.forEach((_, i) => {
                        const k = flown(i, p)
                        if (!k) return
                        c.save()
                        c.setLineDash([16 / z, 12 / z])
                        c.beginPath()
                        for (let j = 0; j <= 30; j++) c.lineTo(...arc(i, k * j / 30))
                        c.stroke()
                        c.restore()
                        const q = seg(p, T0 + i * leg + leg * 0.72, 0.3)
                        if (q) at(c, ...pts[i], 0, back(q) / z, () => { c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fillStyle = PEN; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke() })
                        // 抵達時的一圈漣漪
                        const w = seg(p, T0 + i * leg + leg * 0.72, 0.6)
                        if (w > 0 && w < 1) { c.save(); c.globalAlpha *= 1 - w; c.lineWidth = 7 / z; c.beginPath(); c.arc(...pts[i], (20 + out(w) * 90) / z, 0, 7); c.stroke(); c.restore() }
                    })
                    if (stops.length && p > T0 && p < end) {
                        const k = flown(now, p), [x, y] = arc(now, k), [x2, y2] = arc(now, Math.min(1, k + 0.03)), [x1, y1] = arc(now, Math.max(0, k - 0.03))
                        at(c, x, y, Math.atan2(y2 - y1, x2 - x1), (1 + Math.sin(k * Math.PI) * 0.35) / z, () => plane(c))
                    }
                    c.restore()
                    pins.forEach(({ from: f, to, rot, s }, i) => {
                        const t0 = end + 0.55 + i * 0.12, k = seg(p, t0, 0.3)
                        if (!k) return
                        c.save()
                        c.strokeStyle = PEN
                        c.lineWidth = 5
                        c.setLineDash([14, 11])
                        c.beginPath()
                        c.moveTo(...f)
                        c.quadraticCurveTo((f[0] + to[0]) / 2, (f[1] + to[1]) / 2 - 36, ...to)
                        c.globalAlpha *= k
                        c.stroke()
                        c.restore()
                        pop(c, p, t0, to[0], to[1], rot, s)
                    })
                })
                pop(c, p, 0.3, 540, 232, -0.04, strap)
                line(c, p, Math.max(0.9, end - 0.3))
            }
        },
        people(bake) {
            const q = r.people!, abroad = q.abroad > 0, n = abroad ? q.abroadMates : q.mates, rows = q.trips.slice(-6), h = 180 + rows.length * 116
            const top = bake(980, 560, c => {
                torn(c, -490, -280, 980, 560, '#fff', 11, 1)
                text(c, n ? `${word}一起${abroad ? '出國' : '出門'}的有` : word, -420, -160, { ...PEN_HAND, s: 72 })
            })
            const sheet = paper(bake, 960, h), strap = tapeOf(bake, 270, '#F0C24B', 'grid', '#FFF7DA'), y0 = 830
            const sub = abroad ? `出國 ${q.abroad} 趟，在國外 ${q.abroadDays} 天` : `一共 ${r.totals.trips} 趟，${r.totals.days} 天`
            return (c, p) => {
                fall(c, p, 0, 540, 480, -0.014, top)
                at(c, 540, 480, -0.014, 1, () => {
                    if (n) { if (p > 0.3) counter(c, n, '個人', -420, 130, seg(p, 0.3, 0.7), 310, PEN, 840) } else write(c, abroad ? '一個人出國' : '一個人出門', -420, 80, seg(p, 0.3, 0.7), { f: HAND, s: 150, c: PEN })
                    write(c, sub, -420, 225, seg(p, 0.9, 0.6), { ...PEN_HAND, s: 58, c: GREY })
                })
                fall(c, p, 0.6, 540, y0 + h / 2, 0.008, () => {
                    sheet(c)
                    text(c, '每一趟有幾個旅伴', -420, -h / 2 + 96, { f: HAND, s: 64, c: BLUE })
                    rows.forEach((t, i) => {
                        const y = -h / 2 + 208 + i * 116, t0 = 1 + i * 0.22, name = clipChars(t.place, 7), shown = Math.min(t.mates, 7)
                        write(c, `${t.month} 月`, -420, y, seg(p, t0, 0.2), { ...PEN_HAND, s: 48, c: GREY })
                        write(c, name, -285, y, seg(p, t0, 0.3), { ...PEN_HAND, s: fitSize(c, name, 215, { s: 58, f: HAND }) })
                        for (let k = 0; k < shown; k++) {
                            const j = seg(p, t0 + 0.2 + k * 0.08, 0.36)
                            // 小人一個一個跳出來
                            if (j) at(c, -35 + k * 52, y + 10 - Math.sin(j * Math.PI) * 34, 0, back(Math.min(1, j * 1.6)), () => person(c, 0, 0, 70, NAVY))
                        }
                        const k = seg(p, t0 + 0.2 + shown * 0.08, 0.25)
                        if (k) text(c, t.mates ? `${t.mates} 人` : '自己一個人', t.mates ? 425 : -60, y, { ...PEN_HAND, s: 52, al: t.mates ? 'right' : 'left', c: t.mates ? INK : GREY, a: k })
                    })
                })
                pop(c, p, 0.95, 540, y0 - 6, 0.03, strap)
                const room = 1740 - y0 - h
                if (room > 150 && p > 1.2) apei(c, lerp(1250, 800, out(seg(p, 1.2, 0.8))), 1720, Math.min(420, room), p, seg(p, 1.2, 0.8) < 1 ? (seg(p, 1.2, 0.8) * 2) % 1 : 1 + p - 2)
                known(c, p)
            }
        },
        plan(bake) {
            const q = r.plan!, gone = q.skipped.length, went = q.planned ? q.went / q.planned : 1
            const top = bake(980, 780, c => torn(c, -490, -390, 980, 780, '#fff', 12, 1)), strap = tapeOf(bake, 270, '#EDA9BA', 'leaf', '#FFF1F3')
            const list = note(bake, 540, 520, '#F6D568'), side = ([[q.wishes, '個想去的', '還沒排進行程', '#A9D3E0'], [q.upcoming, '趟排好了', '等著出發', '#BFD9A8']] as const).filter(s => s[0]), sides = side.map(s => note(bake, 440, 245, s[3]))
            return (c, p) => {
                fall(c, p, 0, 540, 570, 0.006, top)
                at(c, 540, 570, 0.006, 1, () => {
                    write(c, `排了 ${q.planned} 個地方`, -420, -240, seg(p, 0.3, 0.5), { ...PEN_HAND, s: 96 })
                    const k = inout(seg(p, 0.7, 0.9)), w = 840 * went * k, r2 = inout(seg(p, 1.5, 0.4)), rw = Math.max(24, 840 * (1 - went)) * r2
                    if (k) { c.fillStyle = NAVY; box(c, -420, -165, Math.max(12, w - (gone ? Math.max(0, 29 - 840 * (1 - went)) : 0)), 92, gone ? [12, 0, 0, 12] : 12); c.fill() }
                    if (gone && r2) { c.fillStyle = RED; box(c, 420 - Math.max(24, 840 * (1 - went)) + 5, -165, Math.max(4, rw - 5), 92, [0, 12, 12, 0]); c.fill() }
                    const key = (x: number, col: string, name: string, n: number, t0: number) => {
                        const a1 = seg(p, t0, 0.25)
                        if (!a1) return
                        c.save()
                        c.globalAlpha *= a1
                        c.fillStyle = col
                        box(c, x, -14, 40, 40, 7)
                        c.fill()
                        text(c, name, x + 58, 24, { ...PEN_HAND, s: 58 })
                        text(c, roll(n, seg(p, t0, 0.8)), x, 228, { f: HAND, s: 210, c: INK })
                        c.restore()
                    }
                    key(-420, NAVY, '去了', q.went, 0.8)
                    key(-20, RED, '沒去成', gone, 1.5)
                    if (q.extra) write(c, `另外臨時多去了 ${q.extra} 個地方`, -420, 325, seg(p, 2, 0.6), { ...PEN_HAND, s: 54, c: GREY })
                })
                pop(c, p, 0.35, 540, 180, -0.03, strap)
                if (gone) fall(c, p, 1.9, 310, 1310, -0.035, () => {
                    list(c)
                    text(c, '下次補上', -225, -155, { ...PEN_HAND, s: 66, c: PEN })
                    q.skipped.slice(0, gone > 4 ? 3 : 4).forEach((n, i) => { const s = clipChars(n, 10); write(c, s, -225, -65 + i * 80, seg(p, 2.2 + i * 0.2, 0.35), { ...PEN_HAND, s: fitSize(c, s, 450, { s: 56, f: HAND }) }) })
                    if (gone > 4) write(c, `還有 ${gone - 3} 個`, -225, 175, seg(p, 2.8, 0.3), { ...PEN_HAND, s: 50, c: '#5C5540' })
                })
                side.forEach(([n, unit, tail], i) => fall(c, p, 2.15 + i * 0.25, gone ? 815 : 760, side.length > 1 ? 1170 + i * 280 : 1290, i ? -0.03 : 0.03, () => {
                    sides[i](c)
                    counter(c, n, unit, -190, 20, seg(p, 2.3 + i * 0.25, 0.5), 120, INK, 385)
                    text(c, tail, -190, 90, { ...PEN_HAND, s: 48 })
                }))
                const free = !gone ? 320 : !side.length ? 820 : 0
                if (free && p > 1.4) apei(c, free, 1640, 500, p, (p - 1.4) / 0.6, 460)
                known(c, p)
            }
        },
        nums(bake) {
            const list = r.nums, colors = ['#F6D568', '#A9D3E0', '#F3B6C2', '#BFD9A8', '#F6D568', '#A9D3E0'], head = heading(bake, `${word}的數字`, 14), rows = Math.ceil(list.length / 2), step = rows > 2 ? 410 : 480
            const notes = list.map((_, i) => note(bake, 470, 350, colors[i]))
            return (c, p) => {
                fall(c, p, 0, 540, 290, -0.008, head)
                list.forEach((x, i) => {
                    // 一拍掉兩張
                    const t0 = 0.4 + i * 0.25, wide = i === list.length - 1 && list.length % 2 === 1
                    fall(c, p, t0, wide ? 540 : i % 2 ? 792 : 288, 640 + Math.floor(i / 2) * step, [-0.03, 0.025, 0.02, -0.03, -0.015, 0.03][i], () => {
                        notes[i](c)
                        text(c, x.label, -195, -85, { ...PEN_HAND, s: 58 })
                        counter(c, x.n, x.unit, -195, 90, seg(p, t0 + 0.15, 1), 180, INK, 395)
                    })
                })
            }
        },
        best(bake) {
            const hasWish = r.wishes.length > 0, liked = r.liked, sheet = paper(bake, 940, 900), im = a.photos[2] || a.photos[0]
            const strap = tapeOf(bake, 310, '#F0C24B', 'grid', '#FFF7DA'), wish = note(bake, im ? 540 : 800, 480, '#A9D3E0'), shot = im ? bake(462, 402, c => print(c, im, 410, 350, 1)) : null, y = liked.length ? 1390 : 700, w0 = liked.length ? 1.9 : 0.1
            return (c, p) => {
                if (liked.length) {
                    fall(c, p, 0, 540, 660, -0.012, sheet)
                    at(c, 540, 660, -0.012, 1, () => {
                        write(c, r.live ? '今年最愛' : `${r.year} 年最愛`, -400, -300, seg(p, 0.3, 0.5), { s: 104, f: HAND, c: BLUE })
                        liked.forEach((l, i) => {
                            const yy = -130 + i * 230, t0 = 0.7 + i * 0.4, n = clipChars(l.name, 16)
                            pop(c, p, t0, -355, yy, 0, q => text(q, i + 1, 0, 42, { s: 116, f: HAND, c: PEN, al: 'center' }))
                            write(c, n, -275, yy + 6, seg(p, t0 + 0.1, 0.45), { ...PEN_HAND, s: fitSize(c, n, 690, { s: 76, f: HAND }) })
                            write(c, wrap(c, l.note, 680, { s: 50, f: HAND }, 1)[0], -275, yy + 78, seg(p, t0 + 0.3, 0.4), { s: 50, f: HAND, c: '#4D6B94' })
                            if (i < liked.length - 1) penLine(c, seg(p, t0 + 0.3, 0.4), squig(-400, yy + 118, 800), '#D3DCE2', 3)
                        })
                    })
                    pop(c, p, 0.35, 540, 212, 0.03, strap)
                }
                if (shot) fall(c, p, w0, hasWish ? 800 : 540, y + 20, 0.07, shot)
                if (hasWish) fall(c, p, w0 + 0.2, shot ? 320 : 540, y, -0.04, () => {
                    wish(c)
                    const w = shot ? 540 : 800
                    text(c, r.live ? '明年還想去' : '還想去', -w / 2 + 44, -140, { ...PEN_HAND, s: 66, c: PEN })
                    r.wishes.slice(0, 4).forEach((n, i) => { const s = clipChars(n, 12); write(c, s, -w / 2 + 44, -50 + i * 74, seg(p, w0 + 0.5 + i * 0.18, 0.35), { ...PEN_HAND, s: fitSize(c, s, w - 88, { s: 56, f: HAND }) }) })
                })
                if (!(hasWish && liked.length) && p > 1.6 && !(shot && liked.length)) apei(c, 540, 1660, liked.length ? 440 : 560, p, (p - 1.6) / 0.6)
            }
        },
        stickers(bake) {
            const n = a.badges.length, cols = n > 8 ? 3 : 2, rows = Math.max(1, Math.ceil(n / cols)), w = cols === 3 ? 275 : rows > 3 ? 300 : 380, step = Math.min(cols === 3 ? 330 : 430, 1240 / rows), y0 = 1090 - (rows - 1) * step / 2
            const arts = a.badges.map(b => sticker(bake, b.id, stickerBox(b.id)[2] > 0 && b.id.includes('city') ? w * 0.94 : w)), gap = Math.min(0.25, 2 / Math.max(1, n))
            const strip = bake(960, 230, c => torn(c, -480, -115, 960, 230, '#fff', 4, 1))
            return (c, p) => {
                fall(c, p, 0, 540, 300, 0.008, strip)
                at(c, 540, 300, 0.008, 1, () => {
                    const k = seg(p, 0.25, 0.5 + n * gap), t = `${word}收集了 ${r.stickerCount} 張貼紙`
                    if (p > 0.25) text(c, `${word}收集了 ${roll(r.stickerCount, k)} 張貼紙`, 0, 32, { ...PEN_HAND, s: fitSize(c, t, 840, { s: 88, f: HAND }), al: 'center' })
                })
                arts.forEach((s, i) => {
                    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), x = 540 + (i % cols - (inRow - 1) / 2) * (cols === 3 ? 325 : 450), y = y0 + row * step + (i % 2 ? 12 : -12), t0 = 0.5 + i * gap
                    const k = seg(p, t0, 0.28)
                    if (!k) return
                    // 從手上拍到桌上：由大到小，落下那一下周圍揚一圈
                    const e = k ** 2, q = seg(p, t0 + 0.24, 0.35)
                    if (q > 0 && q < 1) { c.save(); c.globalAlpha *= (1 - q) * 0.7; c.strokeStyle = '#FCFAF3'; c.lineWidth = 8; c.beginPath(); c.arc(x, y, w * (0.45 + q * 0.3), 0, 7); c.stroke(); c.restore() }
                    at(c, x, y, [-0.1, 0.06, -0.05, 0.09][i % 4] + Math.sin(p * 2.2 + i) * 0.018, lerp(2.1, 1, e) * (1 + Math.sin(q * Math.PI) * 0.05), () => { c.globalAlpha *= clamp(k * 2.5); s(c) })
                })
            }
        },
        collect(bake) {
            const top = r.tops, prog = r.progress, h1 = 230 + top.length * 118, y1 = 220 + h1 / 2, h2 = 190 + prog.length * 122, y2 = Math.min(220 + h1 + 70 + h2 / 2, 1700 - h2 / 2), max = top[0].n
            const a1 = bake(980, h1, c => { torn(c, -490, -h1 / 2, 980, h1, '#fff', 15, 1); text(c, `${word}去最多的`, -420, -h1 / 2 + 124, { ...PEN_HAND, s: 86 }) }), a2 = prog.length ? paper(bake, 960, h2) : null
            return (c, p) => {
                fall(c, p, 0, 540, y1, -0.008, a1)
                at(c, 540, y1, -0.008, 1, () => top.forEach((t, i) => {
                    const y = -h1 / 2 + 238 + i * 118, t0 = 0.4 + i * 0.16, k = out(seg(p, t0, 0.9)), w = Math.max(16, 480 * t.n / max * k)
                    write(c, t.name, -420, y, seg(p, t0, 0.25), { ...PEN_HAND, s: fitSize(c, t.name, 215, { s: 60, f: HAND }) })
                    if (!k) return
                    c.fillStyle = NAVY
                    box(c, -185, y - 54, w, 68, [0, 12, 12, 0])
                    c.fill()
                    text(c, `${Math.round(t.n * k)} 個`, -165 + w, y, { ...PEN_HAND, s: 56 })
                }))
                if (a2) fall(c, p, 1.4, 540, y2, 0.01, () => {
                    a2(c)
                    text(c, '圖鑑到現在', -420, -h2 / 2 + 108, { f: HAND, c: BLUE, s: 76 })
                    prog.forEach((q, i) => {
                        const y = -h2 / 2 + 220 + i * 122, k = out(seg(p, 1.7 + i * 0.18, 0.9))
                        text(c, q.label, -420, y, { ...PEN_HAND, s: 58 })
                        c.fillStyle = '#E4DEC9'
                        box(c, -265, y - 45, 430, 48, 24)
                        c.fill()
                        if (q.have && k) { c.fillStyle = GREEN; box(c, -265, y - 45, Math.max(48, 430 * q.have / q.all * k), 48, 24); c.fill() }
                        text(c, `${Math.round(q.have * k)} / ${q.all}`, 425, y, { ...PEN_HAND, s: 58, al: 'right' })
                    })
                })
                else if (p > 1.2) apei(c, 540, 1660, 560, p, (p - 1.2) / 0.6)
            }
        },
        end(bake) {
            const cities = cityBadges(a), pick = [...new Set([cities[0], a.badges.find(b => !cities.includes(b.id))?.id, cities[1], cities[2]])].filter((x): x is string => !!x), arts = pick.map(id => sticker(bake, id, 240))
            const spots: Pt[] = [[190, 330], [890, 360], [170, 1010], [915, 1000]], n = r.next, pay = o.money && r.spendTwd > 0, strip = bake(980, 350, c => torn(c, -490, -175, 980, 350, '#fff', 6, 1)), bill = pay ? note(bake, 740, 180, '#F6D568') : null
            const [big, small] = n ? [n.daysLeft === 1 ? '明天就出發' : `再 ${n.daysLeft} 天出發`, clipChars(n.title, 18)] : r.live ? ['下一趟，去哪裡呢？', `${r.year} 年，謝謝一起出門的日子`] : [`謝謝 ${r.year} 年`, '每一趟都收在護照裡']
            return (c, p) => {
                arts.forEach((s, i) => pop(c, p, 0.3 + i * 0.15, spots[i][0], spots[i][1], i % 2 ? 0.14 : -0.14, s))
                // 開心地一直跳
                apei(c, 540, 1130, 720, p, p < 0.3 ? -1 : ((p - 0.3) % 1) / 0.6, 640)
                fall(c, p, 0.5, 540, 1320, 0.014, strip)
                at(c, 540, 1320, 0.014, 1, () => {
                    write(c, big, 0, 0, seg(p, 0.85, 0.6), { ...PEN_HAND, s: fitSize(c, big, 860, { s: 124, f: HAND }), al: 'center' })
                    write(c, small, 0, 100, seg(p, 1.35, 0.6), { ...PEN_HAND, s: fitSize(c, small, 840, { s: 66, f: HAND }), c: GREY, al: 'center' })
                })
                if (bill) fall(c, p, 1.7, 540, 1610, -0.03, () => { bill(c); const t = `每人旅費 NT$${r.spendTwd.toLocaleString()}`; text(c, t, 0, 24, { ...PEN_HAND, s: fitSize(c, t, 660, { s: 68, f: HAND }), al: 'center' }) })
                confetti(c, p, 0.4)
            }
        },
    }
    /** 只翻得到幾趟的行程時，在下面註明 */
    function known(c: Ctx, p: number) {
        if (r.known < r.trips.length) text(c, `只算這台裝置上有的 ${r.known} 趟`, 540, 1810, { f: HAND, s: 44, c: '#fff', al: 'center', a: seg(p, 1, 0.4) })
    }

    // ---- 每一幕的小圖，看不到之後就放掉 ----
    const ready = new Map<number, { frame: Frame; els: HTMLCanvasElement[] }>()
    let keep = false
    function scene(i: number) {
        let s = ready.get(i)
        if (!s) {
            const els: HTMLCanvasElement[] = [], pad = 70
            const bake: Bake = (w, h, paint, zoom = 1) => {
                const q = o.scale * zoom, el = newCanvas(Math.ceil((w + pad * 2) * q), Math.ceil((h + pad * 2) * q))
                el[1].scale(q, q)
                el[1].translate(w / 2 + pad, h / 2 + pad)
                paint(el[1])
                els.push(el[0])
                return c => c.drawImage(el[0], -w / 2 - pad, -h / 2 - pad, el[0].width / q, el[0].height / q)
            }
            ready.set(i, s = { frame: SCENES[plan.scenes[i].id](bake), els })
        }
        return s
    }
    const drop = (i: number) => { ready.get(i)?.els.forEach(e => { e.width = e.height = 0 }); ready.delete(i) }
    const [shade, sc] = newCanvas(W / 4, H / 4)
    sc.scale(0.25, 0.25)
    light(sc, H)

    return {
        seconds: plan.seconds,
        async prepare() {
            keep = true
            for (let i = 0; i < plan.scenes.length; i++) { scene(i); await new Promise(f => setTimeout(f)) }
        },
        draw(c, t) {
            const { scenes } = plan
            let i = scenes.length - 1
            while (i > 0 && t < scenes[i].start - PAN / 2) i--
            // 鏡頭：這一幕剛開始的前後，從上一幕移過來
            const k = i ? inout(clamp((t - scenes[i].start + PAN / 2) / PAN)) : 1, show = k < 1 ? [i - 1, i] : [i]
            if (!keep) for (const j of [...ready.keys()]) if (j < show[0]) drop(j)
            c.save()
            for (const j of show) {
                const s = scenes[j], x = (j - i + 1 - k) * W
                c.save()
                c.translate(x, 0)
                mat(c, 0, H)
                // 每一幕慢慢往前推一點
                const z = 1 + 0.025 * clamp((t - s.start) / s.sec)
                c.translate(W / 2, H / 2)
                c.scale(z, z)
                c.translate(-W / 2, -H / 2)
                scene(j).frame(c, t - s.start + PAN / 4)
                c.restore()
            }
            c.drawImage(shade, 0, 0, W, H)
            c.restore()
        },
        destroy() { for (const j of [...ready.keys()]) drop(j) },
    }
}

/** 紙飛機，機頭朝右 */
function plane(c: Ctx) {
    c.save()
    shadow(c, 'rgba(2,22,20,.4)', 10, 6, 12)
    c.fillStyle = '#fff'
    c.beginPath()
    c.moveTo(48, 0)
    c.lineTo(-40, -34)
    c.lineTo(-24, 0)
    c.lineTo(-40, 34)
    c.closePath()
    c.fill()
    c.restore()
    c.fillStyle = '#C9D7E2'
    c.beginPath()
    c.moveTo(48, 0)
    c.lineTo(-24, 0)
    c.lineTo(-40, 34)
    c.closePath()
    c.fill()
    c.strokeStyle = INK
    c.lineWidth = 3
    c.lineJoin = 'round'
    c.beginPath()
    c.moveTo(48, 0)
    c.lineTo(-40, -34)
    c.lineTo(-24, 0)
    c.lineTo(-40, 34)
    c.closePath()
    c.moveTo(48, 0)
    c.lineTo(-24, 0)
    c.stroke()
}
