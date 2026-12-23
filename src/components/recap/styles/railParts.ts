/** 一條鐵路的零件：旅伴、月台、看板、火車、汽車、巴士、渡輪、飛機。全部平塗色塊，不加光澤和柔影 */
import { at, box, clamp, fitSize, flat, lerp, MARKER, NUM, photo, rnd, shadow, text, W, wrap, type Ctx, type Pt } from './kit'
import { lampost, night, platformTop, track, uAt, view } from './railWorld'

export const CREAM = '#FBF2DF'
export const INK = '#1E313B'
const WOOD = '#6A5140'
/** 飛機塗裝：紅、機身、陰影、引擎藍 */
const LIV = ['#C8432F', '#F7EDD8', '#DCCDB2', '#2F5D73']

type Img = CanvasImageSource & { width: number; height: number }

export interface Traveler {
    i: number
    coat: string
    leg: string
    hair: string
    scarf?: string
    pack?: string
    bag?: string
    hat?: string
    long?: boolean
    /** 舉手揮揮 */
    up?: boolean
}
const TEAM: Traveler[] = [
    { i: 0, coat: '#D94F3D', leg: '#33414C', hair: '#33241E', scarf: '#F4D27A', pack: '#7C3029' },
    { i: 1, coat: '#F0B13C', leg: '#5A4A62', hair: '#4A3126', scarf: '#FFF6E6', long: true, hat: '#4F86A6', bag: '#4FA3A5' },
    { i: 2, coat: '#3C6E9C', leg: '#2D3640', hair: '#221C1B', scarf: '#D94F3D' },
    { i: 3, coat: '#5E8C5A', leg: '#4A3F38', hair: '#5A4334', scarf: '#F2E3C4', pack: '#B9743F' },
    { i: 4, coat: '#B0698B', leg: '#39404C', hair: '#2B211F', scarf: '#F4D27A', long: true },
]
/** 旅伴有幾位就畫幾位（最多 5 位）；冬天才圍圍巾、戴毛帽 */
export function travelers(n: number): Traveler[] {
    const cold = view.season === 'winter'
    return TEAM.slice(0, clamp(n, 1, 5)).map(o => (cold ? o : { ...o, scarf: undefined, hat: undefined }))
}

/** 一位旅伴 */
export function person(c: Ctx, x: number, y: number, s: number, o: Traveler, t: number) {
    at(c, x, y, 0, s, () => {
        const br = Math.sin(t * 2.4 + o.i) * 1.2
        c.fillStyle = 'rgba(15,25,40,.18)'
        c.beginPath()
        c.ellipse(4, 1, 32, 5, 0, 0, 7)
        c.fill()
        if (o.bag) {
            c.fillStyle = o.bag
            box(c, 28, -46, 34, 42, 6)
            c.fill()
            c.fillStyle = 'rgba(255,255,255,.28)'
            c.fillRect(36, -42, 4, 34)
            c.fillRect(48, -42, 4, 34)
            c.strokeStyle = '#56646C'
            c.lineWidth = 3.5
            c.beginPath()
            c.moveTo(38, -46)
            c.lineTo(38, -70)
            c.lineTo(52, -70)
            c.lineTo(52, -46)
            c.stroke()
            c.fillStyle = '#2A3238'
            c.beginPath()
            c.arc(35, -3, 4, 0, 7)
            c.arc(55, -3, 4, 0, 7)
            c.fill()
        }
        c.fillStyle = o.leg
        box(c, -13, -44, 11, 41, 4)
        c.fill()
        box(c, 2, -44, 11, 41, 4)
        c.fill()
        c.fillStyle = '#3A2D28'
        box(c, -16, -7, 15, 7, [4, 3, 2, 2])
        c.fill()
        box(c, 1, -7, 15, 7, [4, 3, 2, 2])
        c.fill()
        c.translate(0, br)
        if (o.pack) {
            c.fillStyle = o.pack
            box(c, -31, -92, 20, 42, 8)
            c.fill()
        }
        c.fillStyle = o.coat
        c.beginPath()
        c.moveTo(-15, -98)
        c.quadraticCurveTo(0, -106, 15, -98)
        c.lineTo(21, -36)
        c.quadraticCurveTo(0, -31, -21, -36)
        c.closePath()
        c.fill()
        c.fillStyle = 'rgba(20,20,40,.12)'
        c.beginPath()
        c.moveTo(6, -101)
        c.lineTo(15, -98)
        c.lineTo(21, -36)
        c.lineTo(8, -34)
        c.fill()
        c.strokeStyle = o.coat
        c.lineWidth = 10
        c.lineCap = 'round'
        c.beginPath()
        c.moveTo(14, -90)
        if (o.up) c.lineTo(34, -112 - Math.sin(t * 6) * 5)
        else c.lineTo(o.bag ? 36 : 19, -64)
        c.stroke()
        c.strokeStyle = 'rgba(20,20,40,.14)'
        c.lineWidth = 2
        c.beginPath()
        c.moveTo(-14, -88)
        c.lineTo(-17, -58)
        c.stroke()
        c.fillStyle = '#F1C6A2'
        c.fillRect(-5, -110, 10, 12)
        c.beginPath()
        c.arc(0, -122, 16, 0, 7)
        c.fill()
        c.fillStyle = o.hair
        c.beginPath()
        c.arc(0, -125, 17.5, Math.PI * 0.96, Math.PI * 2.06)
        c.quadraticCurveTo(8, -131, -2, -130)
        c.quadraticCurveTo(-12, -128, -15, -115)
        c.fill()
        if (o.long) {
            box(c, -18, -128, 9, 34, 5)
            c.fill()
        }
        if (o.hat) {
            c.fillStyle = o.hat
            c.beginPath()
            c.arc(0, -128, 18, Math.PI, 0)
            c.fill()
            box(c, -20, -131, 40, 9, 4)
            c.fill()
            c.beginPath()
            c.arc(0, -149, 6, 0, 7)
            c.fill()
        }
        c.fillStyle = '#2B2523'
        c.beginPath()
        c.arc(5, -121, 1.9, 0, 7)
        c.arc(12, -121, 1.7, 0, 7)
        c.fill()
        c.fillStyle = 'rgba(225,110,95,.35)'
        c.beginPath()
        c.arc(3, -115.5, 3.4, 0, 7)
        c.fill()
        if (!o.scarf) return
        c.fillStyle = o.scarf
        box(c, -14, -108, 28, 11, 5)
        c.fill()
        box(c, -13, -102, 10, 26, 4)
        c.fill()
    })
}

/** 月台，回傳地面高度 */
export function platform(c: Ctx, x0: number, x1: number, H: number) {
    const y = platformTop(H)
    c.fillStyle = 'rgba(10,30,35,.2)'
    c.fillRect(x0 - 6, y + 34, x1 - x0 + 24, 12)
    const g = flat(c, 0, y, 0, y + 44)
    g.addColorStop(0, '#D9D5CC')
    g.addColorStop(0.3, '#B9B5AC')
    g.addColorStop(1, '#8B8A86')
    c.fillStyle = g
    c.fillRect(x0, y, x1 - x0, 44)
    c.fillStyle = '#EDE9E0'
    c.fillRect(x0, y - 4, x1 - x0, 8)
    c.fillStyle = '#E8B830'
    c.fillRect(x0 + 8, y + 4, x1 - x0 - 16, 6)
    c.fillStyle = 'rgba(30,40,45,.18)'
    for (let q = x0 + 60; q < x1; q += 60) c.fillRect(q, y + 12, 2.5, 32)
    return y
}

/** 月台的屋頂和站名橫條 */
export function roof(c: Ctx, x0: number, x1: number, y: number, H: number, lab: string, lab2: string, cc: string) {
    const w = x1 - x0,
        py = platformTop(H)
    const post = (x: number) => {
        const g = flat(c, x - 11, 0, x + 11, 0)
        g.addColorStop(0, '#8DA2AB')
        g.addColorStop(0.35, '#5D747F')
        g.addColorStop(1, '#3A4F59')
        c.fillStyle = g
        c.fillRect(x - 10, y + 40, 20, py - y - 40)
        c.fillStyle = '#35474F'
        c.fillRect(x - 17, py - 14, 34, 14)
        c.strokeStyle = '#4C626D'
        c.lineWidth = 9
        for (const s of [-1, 1]) {
            c.beginPath()
            c.moveTo(x, y + 118)
            c.quadraticCurveTo(x + s * 10, y + 66, x + s * 52, y + 50)
            c.stroke()
        }
    }
    post(x0 + 58)
    post(x1 - 58)
    c.fillStyle = '#5E3A33'
    c.beginPath()
    c.moveTo(x0 - 26, y + 6)
    c.lineTo(x0 + 26, y - 44)
    c.lineTo(x1 - 26, y - 44)
    c.lineTo(x1 + 26, y + 6)
    c.fill()
    c.strokeStyle = 'rgba(255,220,190,.16)'
    c.lineWidth = 3
    for (let i = 1; i < 24; i++) {
        const q = i / 24
        c.beginPath()
        c.moveTo(lerp(x0 + 26, x1 - 26, q), y - 44)
        c.lineTo(lerp(x0 - 26, x1 + 26, q), y + 6)
        c.stroke()
    }
    c.fillStyle = 'rgba(255,235,210,.25)'
    c.fillRect(x0 + 26, y - 46, w - 52, 5)
    c.fillStyle = CREAM
    c.fillRect(x0 - 26, y + 4, w + 52, 48)
    c.fillStyle = cc
    c.fillRect(x0 - 26, y + 46, w + 52, 8)
    text(c, lab, x0 + 8, y + 41, { s: 34, w: 900, c: INK })
    text(c, lab2, x1 - 8, y + 41, { s: 34, w: 700, c: INK, al: 'right' })
    c.fillStyle = 'rgba(15,30,40,.18)'
    c.fillRect(x0, y + 54, w, 9)
}

/** 吊掛看板的鐵杆 */
export function rods(c: Ctx, xs: number[], y0: number, y1: number) {
    c.fillStyle = '#51656E'
    for (const x of xs) {
        c.fillRect(x - 4, y0, 8, y1 - y0)
        c.fillStyle = '#3A4B53'
        c.fillRect(x - 9, y1 - 7, 18, 9)
        c.fillStyle = '#51656E'
    }
}

/** 掛在月台上的照片 */
export function poster(c: Ctx, x: number, y: number, w: number, h: number, k: Img) {
    c.save()
    shadow(c, 'rgba(10,25,40,.32)', 0, 0, 14)
    c.fillStyle = '#5E3A33'
    box(c, x - 18, y - 18, w + 36, h + 36, 10)
    c.fill()
    c.restore()
    c.fillStyle = CREAM
    c.fillRect(x - 9, y - 9, w + 18, h + 18)
    photo(c, k, x, y, w, h)
    c.fillStyle = '#59686F'
    for (const [a, b] of [[x - 9, y - 9], [x + w + 9, y - 9], [x - 9, y + h + 9], [x + w + 9, y + h + 9]]) {
        c.beginPath()
        c.arc(a, b, 4, 0, 7)
        c.fill()
    }
}

/** 站牌 */
export function sign(c: Ctx, x: number, y: number, w: number, name: string, prev: string, next: string, cc: string) {
    const h = 150
    c.save()
    shadow(c, 'rgba(10,25,40,.28)', 0, 0, 9)
    c.fillStyle = '#3F535B'
    box(c, x - w / 2 - 7, y - 7, w + 14, h + 14, 9)
    c.fill()
    c.restore()
    c.fillStyle = CREAM
    box(c, x - w / 2, y, w, h, 4)
    c.fill()
    text(c, name, x, y + 80, { s: fitSize(c, name, w - 80, { s: 74, w: 900, ls: 4 }), w: 900, c: INK, al: 'center', ls: 4 })
    c.fillStyle = cc
    c.fillRect(x - w / 2, y + 98, w, 17)
    c.fillStyle = '#fff'
    c.fillRect(x - 17, y + 93, 34, 27)
    c.fillStyle = '#D8392F'
    c.fillRect(x - 12, y + 97, 24, 19)
    const small = { s: 25, w: 700, c: INK }
    if (prev) text(c, wrap(c, `← ${prev}`, w / 2 - 34, small, 1)[0], x - w / 2 + 20, y + 141, small)
    if (next) text(c, wrap(c, `${next} →`, w / 2 - 34, small, 1)[0], x + w / 2 - 20, y + 141, { ...small, al: 'right' })
}

/** 長椅 */
export function bench(c: Ctx, x: number, y: number) {
    c.fillStyle = '#3E525C'
    c.fillRect(x - 62, y - 26, 7, 26)
    c.fillRect(x + 55, y - 26, 7, 26)
    c.fillStyle = WOOD
    box(c, x - 76, y - 34, 152, 9, 3)
    c.fill()
    box(c, x - 72, y - 66, 144, 8, 3)
    c.fill()
    box(c, x - 72, y - 52, 144, 8, 3)
    c.fill()
    c.fillStyle = '#3E525C'
    c.fillRect(x - 60, y - 68, 5, 38)
    c.fillRect(x + 55, y - 68, 5, 38)
}

/** 販賣機 */
export function vend(c: Ctx, x: number, y: number) {
    c.fillStyle = 'rgba(15,25,40,.16)'
    c.fillRect(x - 32, y - 3, 74, 6)
    c.fillStyle = '#C93A34'
    box(c, x - 32, y - 116, 64, 114, 5)
    c.fill()
    c.fillStyle = '#9F2A27'
    c.fillRect(x + 22, y - 112, 10, 108)
    c.fillStyle = '#EAF6F8'
    c.fillRect(x - 26, y - 108, 46, 56)
    for (let r = 0; r < 3; r++)
        for (let i = 0; i < 5; i++) {
            c.fillStyle = ['#3E86B8', '#E0A530', '#4F9A63', '#D9573F', '#7B5B9A'][(i + r * 2) % 5]
            c.fillRect(x - 23 + i * 8.6, y - 104 + r * 18, 6, 12)
        }
    c.fillStyle = '#2C3439'
    c.fillRect(x - 26, y - 24, 40, 13)
}

/** 一節火車；front 是車頭、tail 是車尾 */
export function railcar(c: Ctx, cx: number, H: number, front: boolean, tail = false) {
    const wx = cx + view.cam,
        y = track(wx, H),
        r = Math.atan2(track(wx + 60, H) - track(wx - 60, H), 120),
        n = night(cx)
    at(c, cx, y, r, 1, () => {
        const L = 300,
            h = 104
        c.fillStyle = 'rgba(8,20,28,.25)'
        c.fillRect(-L / 2 + 8, 0, L - 10, 9)
        c.fillStyle = '#262E33'
        c.fillRect(-L / 2 + 14, -18, L - 40, 14)
        for (const w of [-104, -64, 56, 96]) {
            c.fillStyle = '#1B2125'
            c.beginPath()
            c.arc(w, -8, 13, 0, 7)
            c.fill()
            c.fillStyle = '#75838A'
            c.beginPath()
            c.arc(w, -8, 8, 0, 7)
            c.fill()
            c.strokeStyle = '#2B3338'
            c.lineWidth = 2.5
            for (let k = 0; k < 2; k++) {
                const a = wx / 13 + k * 1.57
                c.beginPath()
                c.moveTo(w - 7 * Math.cos(a), -8 - 7 * Math.sin(a))
                c.lineTo(w + 7 * Math.cos(a), -8 + 7 * Math.sin(a))
                c.stroke()
            }
        }
        const body = () => {
            c.beginPath()
            if (front) {
                c.moveTo(-L / 2, -16)
                c.lineTo(-L / 2, -h)
                c.quadraticCurveTo(-L / 2, -h - 8, -L / 2 + 10, -h - 8)
                c.lineTo(L / 2 - 74, -h - 8)
                c.bezierCurveTo(L / 2 - 30, -h - 6, L / 2 - 4, -56, L / 2 + 4, -30)
                c.quadraticCurveTo(L / 2 + 6, -16, L / 2 - 8, -16)
            } else c.roundRect(-L / 2, -h - 8, L - 6, h - 8, tail ? [16, 8, 4, 10] : [8, 8, 4, 4])
            c.closePath()
        }
        c.fillStyle = '#6C7A81'
        box(c, -90, -h - 19, 62, 13, 4)
        c.fill()
        box(c, 10, -h - 19, 62, 13, 4)
        c.fill()
        if (!front) {
            c.strokeStyle = '#4B585F'
            c.lineWidth = 4
            c.beginPath()
            c.moveTo(-30, -h - 10)
            c.lineTo(-10, -h - 32)
            c.lineTo(-34, -h - 46)
            c.moveTo(-52, -h - 47)
            c.lineTo(-14, -h - 47)
            c.stroke()
        }
        const g = flat(c, 0, -h - 8, 0, -16)
        g.addColorStop(0, '#F06A50')
        g.addColorStop(0.16, '#D93C33')
        g.addColorStop(0.7, '#BE2B2A')
        g.addColorStop(1, '#8E1E22')
        c.fillStyle = g
        body()
        c.fill()
        c.save()
        body()
        c.clip()
        c.fillStyle = '#F6E3B8'
        c.fillRect(-L / 2, -42, L + 10, 6)
        const wg = flat(c, 0, -94, 0, -54)
        if (n > 0.3 || uAt(cx) > 3.75) {
            wg.addColorStop(0, '#FFE7A6')
            wg.addColorStop(1, '#FFC766')
        } else {
            wg.addColorStop(0, '#2E5468')
            wg.addColorStop(1, '#8FC1D2')
        }
        c.fillStyle = '#4C1719'
        box(c, -L / 2 + 44, -98, front ? 168 : 206, 44, 9)
        c.fill()
        c.fillStyle = wg
        for (let i = 0; i < (front ? 4 : 5); i++) {
            box(c, -L / 2 + 49 + i * 41, -94, 36, 36, 6)
            c.fill()
        }
        c.strokeStyle = 'rgba(70,10,15,.55)'
        c.lineWidth = 2.5
        c.strokeRect(-L / 2 + 12, -97, 25, 74)
        c.fillStyle = wg
        c.fillRect(-L / 2 + 17, -91, 15, 28)
        if (front) {
            c.fillStyle = '#1C3442'
            c.beginPath()
            c.moveTo(L / 2 - 78, -h + 6)
            c.bezierCurveTo(L / 2 - 44, -h + 6, L / 2 - 22, -70, L / 2 - 14, -54)
            c.lineTo(L / 2 - 68, -54)
            c.closePath()
            c.fill()
            c.fillStyle = 'rgba(160,215,235,.55)'
            c.beginPath()
            c.moveTo(L / 2 - 68, -h + 12)
            c.lineTo(L / 2 - 56, -h + 13)
            c.lineTo(L / 2 - 50, -58)
            c.lineTo(L / 2 - 64, -58)
            c.fill()
        }
        c.restore()
        if (front) {
            c.fillStyle = '#FFF6D0'
            c.beginPath()
            c.ellipse(L / 2 - 8, -36, 7, 5, 0.4, 0, 7)
            c.fill()
            if (n > 0.05) {
                const q = flat(c, L / 2, 0, L / 2 + 260, 0)
                q.addColorStop(0, `rgba(255,240,180,${0.55 * n})`)
                q.addColorStop(1, 'rgba(255,240,180,0)')
                c.fillStyle = q
                c.beginPath()
                c.moveTo(L / 2 - 4, -40)
                c.lineTo(L / 2 + 260, -86)
                c.lineTo(L / 2 + 260, 20)
                c.lineTo(L / 2 - 4, -30)
                c.fill()
            }
        } else {
            c.fillStyle = '#3A2224'
            c.fillRect(L / 2 - 8, -90, 12, 66)
        }
    })
}

/** 自駕的車 */
export function car(c: Ctx, cx: number, H: number, t: number, team: Traveler[]) {
    const wx = cx + view.cam,
        y = track(wx, H) + 4
    at(c, cx, y + Math.sin(t * 22) * 0.6, 0, 1.12, () => {
        c.fillStyle = 'rgba(8,20,28,.28)'
        c.beginPath()
        c.ellipse(0, 4, 122, 9, 0, 0, 7)
        c.fill()
        c.fillStyle = '#8A6A4A'
        box(c, -54, -116, 38, 24, 5)
        c.fill()
        c.fillStyle = '#3E7D83'
        box(c, -12, -112, 44, 20, 5)
        c.fill()
        c.strokeStyle = '#38454B'
        c.lineWidth = 4
        c.beginPath()
        c.moveTo(-66, -91)
        c.lineTo(44, -91)
        c.stroke()
        const g = flat(c, 0, -90, 0, -12)
        g.addColorStop(0, '#FFFFFF')
        g.addColorStop(0.5, '#F0ECE2')
        g.addColorStop(1, '#C9C3B6')
        c.fillStyle = g
        c.beginPath()
        c.moveTo(-108, -14)
        c.lineTo(-110, -44)
        c.quadraticCurveTo(-108, -54, -94, -56)
        c.lineTo(-76, -86)
        c.quadraticCurveTo(-72, -90, -62, -90)
        c.lineTo(30, -90)
        c.quadraticCurveTo(42, -90, 50, -82)
        c.lineTo(74, -56)
        c.quadraticCurveTo(110, -52, 114, -34)
        c.lineTo(114, -14)
        c.closePath()
        c.fill()
        c.fillStyle = '#4F9AA0'
        c.beginPath()
        c.moveTo(-108, -14)
        c.lineTo(-110, -38)
        c.lineTo(113, -38)
        c.lineTo(114, -14)
        c.fill()
        c.fillStyle = '#2D4C5C'
        for (const q of [[[-84, -57], [-70, -82], [-24, -82], [-24, -57]], [[-17, -57], [-17, -82], [26, -82], [48, -57]]] as Pt[][]) {
            c.beginPath()
            q.forEach((a, i) => (i ? c.lineTo(...a) : c.moveTo(...a)))
            c.fill()
        }
        for (const [x, o] of ([[4, team[0]], [-52, team[1]]] as const)) {
            if (!o) continue
            c.save()
            c.beginPath()
            c.rect(-84, -82, 130, 25)
            c.clip()
            c.fillStyle = '#F1C6A2'
            c.beginPath()
            c.arc(x, -66, 9, 0, 7)
            c.fill()
            c.fillStyle = o.hair
            c.beginPath()
            c.arc(x, -69, 10, Math.PI, 0)
            c.fill()
            c.fillStyle = o.coat
            c.fillRect(x - 11, -58, 22, 8)
            c.restore()
        }
        c.strokeStyle = 'rgba(40,60,70,.35)'
        c.lineWidth = 2
        c.beginPath()
        c.moveTo(-20, -56)
        c.lineTo(-20, -18)
        c.stroke()
        c.fillStyle = '#FFF1C2'
        box(c, 100, -48, 13, 11, 4)
        c.fill()
        c.fillStyle = '#D8392F'
        box(c, -111, -50, 8, 13, 3)
        c.fill()
        for (const x of [-66, 68]) {
            c.fillStyle = '#252C31'
            c.beginPath()
            c.arc(x, -12, 20, 0, 7)
            c.fill()
            c.fillStyle = '#C9D2D5'
            c.beginPath()
            c.arc(x, -12, 11, 0, 7)
            c.fill()
            c.strokeStyle = '#6C7A80'
            c.lineWidth = 3
            for (let k = 0; k < 3; k++) {
                const a = wx / 20 + k * 1.047
                c.beginPath()
                c.moveTo(x - 10 * Math.cos(a), -12 - 10 * Math.sin(a))
                c.lineTo(x + 10 * Math.cos(a), -12 + 10 * Math.sin(a))
                c.stroke()
            }
        }
    })
}

/** 封面的飛機 */
export function airliner(c: Ctx, x: number, y: number, s: number, r: number, team: Traveler[]) {
    const seats = team.map((_, i) => 103 + (i - (team.length - 1) / 2) * 50)
    at(c, x, y, r, s, () => {
        const [RED, BODY, SHADE, BLUE] = LIV,
            pl = (f: string, ...q: Pt[]) => {
                c.fillStyle = f
                c.beginPath()
                q.forEach((a, i) => (i ? c.lineTo(...a) : c.moveTo(...a)))
                c.closePath()
                c.fill()
            }
        // 遠側機翼、尾翼
        pl('#A99C86', [96, -40], [-60, -150], [-100, -150], [-20, -40])
        pl('#A99C86', [-300, -40], [-392, -92], [-420, -92], [-372, -40])
        // 垂直尾翼
        c.save()
        c.beginPath()
        c.moveTo(-236, -46)
        c.quadraticCurveTo(-292, -62, -338, -186)
        c.quadraticCurveTo(-341, -194, -350, -194)
        c.lineTo(-404, -194)
        c.quadraticCurveTo(-412, -194, -410, -184)
        c.lineTo(-384, -36)
        c.closePath()
        c.fillStyle = RED
        c.fill()
        c.clip()
        c.fillStyle = BODY
        c.beginPath()
        c.arc(-352, -128, 25, 0, 7)
        c.fill()
        c.fillStyle = 'rgba(60,20,20,.16)'
        c.fillRect(-420, -200, 34, 170)
        c.restore()
        // 機身
        const body = () => {
            c.beginPath()
            c.moveTo(-392, -46)
            c.lineTo(236, -54)
            c.bezierCurveTo(318, -54, 372, -28, 392, 2)
            c.quadraticCurveTo(398, 12, 384, 20)
            c.bezierCurveTo(350, 42, 300, 52, 236, 52)
            c.lineTo(-110, 52)
            c.bezierCurveTo(-230, 48, -320, 16, -410, -28)
            c.quadraticCurveTo(-418, -44, -392, -46)
            c.closePath()
        }
        body()
        c.fillStyle = BODY
        c.fill()
        c.save()
        body()
        c.clip()
        c.fillStyle = SHADE
        c.beginPath()
        c.moveTo(-420, 60)
        c.lineTo(-420, -22)
        c.quadraticCurveTo(-240, 26, -60, 28)
        c.lineTo(250, 28)
        c.quadraticCurveTo(350, 26, 400, 4)
        c.lineTo(400, 60)
        c.fill()
        c.fillStyle = RED
        c.beginPath()
        c.moveTo(-420, -20)
        c.quadraticCurveTo(-300, 12, -120, 14)
        c.lineTo(400, 14)
        c.lineTo(400, 20)
        c.lineTo(-120, 21)
        c.quadraticCurveTo(-310, 20, -420, -10)
        c.fill()
        c.strokeStyle = 'rgba(70,55,40,.28)'
        c.lineWidth = 2
        for (const q of [-246, 250]) {
            box(c, q, -37, 26, 48, 5)
            c.stroke()
        }
        for (const q of [-150, 90]) {
            c.beginPath()
            c.moveTo(q, -54)
            c.lineTo(q, 52)
            c.stroke()
        }
        for (let i = 0; i < 18; i++) {
            const q = -208 + i * 25
            if (q > seats[0] - 25 && q < seats[seats.length - 1] + 20) continue
            c.fillStyle = '#2F4752'
            box(c, q, -29, 14, 20, 6)
            c.fill()
        }
        c.restore()
        // 旅伴坐窗邊，有幾位就坐幾位
        team.forEach((o, i) => {
            const q = seats[i]
            c.save()
            box(c, q - 9, -34, 26, 31, 9)
            c.fillStyle = '#F6C66B'
            c.fill()
            c.clip()
            c.fillStyle = o.coat
            c.beginPath()
            c.ellipse(q + 4, 2, 13, 10, 0, 0, 7)
            c.fill()
            c.fillStyle = '#EDBE98'
            c.beginPath()
            c.arc(q + 4, -15, 8.5, 0, 7)
            c.fill()
            c.fillStyle = o.hat || o.hair
            c.beginPath()
            c.arc(q + 4, -17.5, 9.2, Math.PI * 0.98, Math.PI * 2.04)
            c.fill()
            c.fillStyle = '#2B2523'
            c.beginPath()
            c.arc(q + 7, -14, 1.3, 0, 7)
            c.arc(q + 11, -14, 1.2, 0, 7)
            c.fill()
            c.restore()
            c.strokeStyle = '#8A7D68'
            c.lineWidth = 2.5
            box(c, q - 9, -34, 26, 31, 9)
            c.stroke()
        })
        // 駕駛艙
        pl('#2F4752', [312, -38], [336, -26], [352, -13], [322, -13], [308, -18])
        c.strokeStyle = BODY
        c.lineWidth = 3
        c.beginPath()
        c.moveTo(328, -32)
        c.lineTo(326, -12)
        c.stroke()
        // 近側機翼、引擎、水平尾翼
        c.fillStyle = '#8F836E'
        box(c, -2, 62, 34, 18, 3)
        c.fill()
        c.fillStyle = BLUE
        c.beginPath()
        c.moveTo(-26, 60)
        c.lineTo(66, 56)
        c.quadraticCurveTo(80, 76, 66, 98)
        c.lineTo(-26, 92)
        c.quadraticCurveTo(-34, 76, -26, 60)
        c.fill()
        c.fillStyle = 'rgba(15,30,45,.28)'
        c.beginPath()
        c.moveTo(-30, 80)
        c.lineTo(73, 80)
        c.quadraticCurveTo(72, 90, 66, 98)
        c.lineTo(-26, 92)
        c.fill()
        c.fillStyle = BODY
        c.beginPath()
        c.moveTo(60, 56)
        c.quadraticCurveTo(82, 56, 80, 77)
        c.quadraticCurveTo(80, 98, 60, 98)
        c.quadraticCurveTo(70, 77, 60, 56)
        c.fill()
        pl('#CDBEA3', [112, 20], [-14, 22], [-186, 176], [-140, 176])
        pl('#B3A48A', [-14, 22], [-186, 176], [-198, 170], [-60, 22])
        pl(RED, [-164, 157], [-186, 176], [-140, 176], [-122, 161])
        pl('#CDBEA3', [-292, -14], [-372, -22], [-452, 34], [-422, 36])
        pl('#B3A48A', [-372, -22], [-452, 34], [-462, 30], [-398, -24])
    })
}

/** 翻牌看板的一格；k 是翻到哪裡 */
export function flap(c: Ctx, x: number, y: number, w: number, h: number, ch: string, k: number, cc = '#F6F2E6') {
    const g = flat(c, 0, y, 0, y + h)
    g.addColorStop(0, '#3B4247')
    g.addColorStop(0.49, '#2B3136')
    g.addColorStop(0.51, '#23292D')
    g.addColorStop(1, '#31373C')
    c.fillStyle = g
    box(c, x, y, w, h, 8)
    c.fill()
    const show = k >= 1 ? ch : /\d/.test(ch) ? String(Math.floor(rnd(Math.floor(k * 14) + x) * 10)) : ch
    if (k > 0) text(c, show, x + w / 2, y + h * 0.5 + h * 0.33, { s: h * 0.92, w: 800, f: NUM, c: cc, al: 'center' })
    c.fillStyle = 'rgba(8,10,12,.75)'
    c.fillRect(x, y + h / 2 - h * 0.008, w, Math.max(1.2, h * 0.016))
    c.fillStyle = '#11161A'
    c.fillRect(x - 1, y + h / 2 - h * 0.05, h * 0.025, h * 0.1)
    c.fillRect(x + w - h * 0.025 + 1, y + h / 2 - h * 0.05, h * 0.025, h * 0.1)
}
/** 市區巴士 */
export function bus(c: Ctx, cx: number, H: number, t: number, team: Traveler[]) {
    const wx = cx + view.cam, lit = night(cx) > 0.3 || uAt(cx) > 3.75
    at(c, cx, track(wx, H) + 4 + Math.sin(t * 20) * 0.5, 0, 1.15, () => {
        c.fillStyle = 'rgba(8,20,28,.28)'
        c.beginPath()
        c.ellipse(0, 4, 168, 9, 0, 0, 7)
        c.fill()
        c.fillStyle = '#C9D0CB'
        box(c, -120, -133, 90, 12, 4)
        c.fill()
        c.fillStyle = '#F4EAD3'
        box(c, -160, -124, 318, 112, [14, 20, 8, 8])
        c.fill()
        c.fillStyle = '#3F7F72'
        c.fillRect(-160, -54, 318, 28)
        c.fillStyle = '#D9A13C'
        c.fillRect(-160, -26, 318, 7)
        c.fillStyle = lit ? '#FFD98A' : '#5F8C9C'
        for (let i = 0; i < 5; i++) {
            box(c, -148 + i * 50, -110, 42, 44, 5)
            c.fill()
        }
        box(c, 118, -112, 40, 62, [4, 16, 4, 4])
        c.fill()
        team.slice(0, 4).forEach((o, i) => {
            const x = -126 + i * 50
            c.save()
            box(c, -148 + i * 50, -110, 42, 44, 5)
            c.clip()
            c.fillStyle = o.coat
            c.beginPath()
            c.ellipse(x, -62, 17, 15, 0, 0, 7)
            c.fill()
            c.fillStyle = '#F1C6A2'
            c.beginPath()
            c.arc(x, -84, 10, 0, 7)
            c.fill()
            c.fillStyle = o.hair
            c.beginPath()
            c.arc(x, -87, 11, Math.PI, 0)
            c.fill()
            c.restore()
        })
        c.strokeStyle = 'rgba(40,60,60,.45)'
        c.lineWidth = 3
        c.strokeRect(68, -104, 38, 86)
        c.fillStyle = '#263038'
        box(c, 40, -122, 74, 10, 3)
        c.fill()
        c.fillStyle = '#FFF1C2'
        box(c, 146, -42, 12, 12, 4)
        c.fill()
        c.fillStyle = '#C8432F'
        box(c, -160, -48, 7, 16, 3)
        c.fill()
        for (const x of [-94, 92]) wheel(c, x, wx, 21)
    })
}
function wheel(c: Ctx, x: number, wx: number, r: number) {
    c.fillStyle = '#252C31'
    c.beginPath()
    c.arc(x, -12, r, 0, 7)
    c.fill()
    c.fillStyle = '#C9D2D5'
    c.beginPath()
    c.arc(x, -12, r * 0.55, 0, 7)
    c.fill()
    c.strokeStyle = '#6C7A80'
    c.lineWidth = 3
    for (let k = 0; k < 3; k++) {
        const a = wx / 20 + k * 1.047, q = r * 0.5
        c.beginPath()
        c.moveTo(x - q * Math.cos(a), -12 - q * Math.sin(a))
        c.lineTo(x + q * Math.cos(a), -12 + q * Math.sin(a))
        c.stroke()
    }
}

/** 渡輪（遠遠的在海上） */
export function ferry(c: Ctx, x: number, y: number, t: number) {
    at(c, x, y + Math.sin(t * 1.6) * 2, Math.sin(t * 1.2) * 0.01, 1, () => {
        const pl = (f: string, ...q: Pt[]) => {
            c.fillStyle = f
            c.beginPath()
            q.forEach(a => c.lineTo(...a))
            c.fill()
        }
        c.fillStyle = 'rgba(248,240,223,.7)'
        box(c, -150, 12, 290, 6, 3)
        c.fill()
        pl('#F7EDD8', [-128, -24], [150, -30], [118, 14], [-112, 14])
        pl('#2F5D73', [-122, -6], [132, -6], [118, 14], [-112, 14])
        pl('#F7EDD8', [-98, -58], [70, -58], [84, -24], [-98, -24])
        pl('#EADFC8', [-70, -84], [34, -84], [46, -58], [-70, -58])
        c.fillStyle = '#C8432F'
        c.fillRect(-46, -118, 30, 34)
        c.fillStyle = '#263038'
        c.fillRect(-46, -118, 30, 9)
        c.fillStyle = uAt(x) > 3.75 ? '#FFD98A' : '#3C515C'
        for (let i = 0; i < 9; i++) c.fillRect(-88 + i * 18, -48, 10, 11)
        for (let i = 0; i < 5; i++) c.fillRect(-58 + i * 19, -76, 11, 10)
    })
}

/** 沒搭飛機的封面：木造小車站，旅伴站在門口 */
export function station(c: Ctx, H: number, name: string, team: Traveler[], t: number) {
    platform(c, 60, W - 60, H)
    const x = W / 2, b = platformTop(H) - 4, w = 560, h = 170, TIMBER = '#5F4636'
    lampost(c, 150, b, 150)
    lampost(c, W - 150, b, 150)
    c.fillStyle = 'rgba(15,30,40,.18)'
    c.fillRect(x - w / 2 - 10, b - 4, w + 30, 6)
    c.fillStyle = '#F2E8D6'
    c.fillRect(x - w / 2, b - h, w, h)
    c.fillStyle = '#8B6A4E'
    c.fillRect(x - w / 2, b - 58, w, 58)
    c.strokeStyle = 'rgba(60,40,30,.35)'
    c.lineWidth = 2.5
    for (let q = x - w / 2; q < x + w / 2; q += 20) {
        c.beginPath()
        c.moveTo(q, b - 58)
        c.lineTo(q, b)
        c.stroke()
    }
    c.fillStyle = TIMBER
    for (const q of [-w / 2, -w / 2 + 130, -86, 74, w / 2 - 142, w / 2 - 12]) c.fillRect(x + q, b - h, 12, h)
    c.fillRect(x - w / 2, b - h, w, 10)
    c.fillRect(x - w / 2, b - 64, w, 9)
    for (const q of [-w / 2 + 22, w / 2 - 120]) {
        c.fillStyle = TIMBER
        c.fillRect(x + q, b - h + 24, 98, 76)
        c.fillStyle = '#FCD793'
        for (let i = 0; i < 3; i++) c.fillRect(x + q + 5 + i * 31, b - h + 29, 27, 66)
    }
    c.fillStyle = '#3C2C24'
    c.fillRect(x - 74, b - 118, 148, 118)
    c.fillStyle = '#F2C27C'
    c.fillRect(x - 66, b - 112, 132, 112)
    c.fillStyle = 'rgba(90,55,30,.5)'
    c.fillRect(x - 2, b - 112, 4, 112)
    // 屋頂
    const ry = b - h
    c.fillStyle = '#46606B'
    c.beginPath()
    c.moveTo(x - w / 2 - 52, ry + 14)
    c.lineTo(x - w / 2 + 56, ry - 96)
    c.lineTo(x + w / 2 - 56, ry - 96)
    c.lineTo(x + w / 2 + 52, ry + 14)
    c.fill()
    c.strokeStyle = 'rgba(255,255,255,.13)'
    c.lineWidth = 3
    for (let i = 1; i < 30; i++) {
        const q = i / 30
        c.beginPath()
        c.moveTo(lerp(x - w / 2 + 56, x + w / 2 - 56, q), ry - 96)
        c.lineTo(lerp(x - w / 2 - 52, x + w / 2 + 52, q), ry + 14)
        c.stroke()
    }
    if (view.snow) {
        c.fillStyle = '#EAF2F4'
        c.beginPath()
        c.moveTo(x - w / 2 + 44, ry - 92)
        c.quadraticCurveTo(x - w / 4, ry - 120, x, ry - 108)
        c.quadraticCurveTo(x + w / 4, ry - 120, x + w / 2 - 44, ry - 92)
        for (let q = x + w / 2 - 44; q > x - w / 2 + 44; q -= 26) c.quadraticCurveTo(q - 13, ry - 60 - rnd(q) * 16, q - 26, ry - 84)
        c.fill()
    }
    c.fillStyle = '#22343C'
    c.fillRect(x - w / 2 - 54, ry + 12, w + 108, 7)
    // 山牆、時鐘、站名
    c.fillStyle = '#F2E8D6'
    c.beginPath()
    c.moveTo(x - 104, ry + 12)
    c.lineTo(x, ry - 78)
    c.lineTo(x + 104, ry + 12)
    c.fill()
    c.strokeStyle = '#33474F'
    c.lineWidth = 15
    c.lineJoin = 'round'
    c.beginPath()
    c.moveTo(x - 124, ry + 18)
    c.lineTo(x, ry - 88)
    c.lineTo(x + 124, ry + 18)
    c.stroke()
    c.fillStyle = '#fff'
    c.strokeStyle = TIMBER
    c.lineWidth = 5
    c.beginPath()
    c.arc(x, ry - 26, 23, 0, 7)
    c.fill()
    c.stroke()
    c.lineWidth = 3.5
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(x, ry - 26)
    c.lineTo(x, ry - 40)
    c.moveTo(x, ry - 26)
    c.lineTo(x + 10, ry - 21)
    c.stroke()
    c.fillStyle = '#4A3527'
    box(c, x - 128, ry + 22, 256, 48, 4)
    c.fill()
    text(c, name, x, ry + 59, { s: fitSize(c, name, 230, { s: 36, f: MARKER, w: 400, ls: 6 }), f: MARKER, w: 400, c: '#F8EBCF', al: 'center', ls: 6 })
    const spots = [-262, 164, 246, -164, 330]
    team.forEach((o, i) => person(c, x + spots[i], b + 16, 1.02, o, t))
}
