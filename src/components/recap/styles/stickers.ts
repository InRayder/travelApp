/**
 * 拼貼用的貼紙（固定素材）。每張畫在 ±150 的框裡，外面會自動描一圈白邊。
 * 挑哪一張看 utils/recapScene.ts 的 stickersOf()。
 */
import type { StickerId } from '../../../utils/recapScene'
import { at, box, newCanvas, rnd, shadow, TAU, text, type Ctx, type Pt } from './kit'

const oval = (c: Ctx, x: number, y: number, a: number, b: number, r = 0) => {
    c.beginPath()
    c.ellipse(x, y, a, b, r, 0, TAU)
}
const fill = (c: Ctx, color: string, path: () => void) => {
    c.fillStyle = color
    c.beginPath()
    path()
    c.fill()
}
/** 熱氣 */
const steam = (c: Ctx, xs: number[], y: number) => {
    c.strokeStyle = '#B9C7C9'
    c.lineWidth = 9
    c.lineCap = 'round'
    for (const x of xs) {
        c.beginPath()
        c.moveTo(x, y)
        c.bezierCurveTo(x - 16, y - 20, x + 16, y - 36, x, y - 58)
        c.stroke()
    }
}

export const STICKER_ART: Record<StickerId, (c: Ctx) => void> = {
    ramen(c) {
        c.lineCap = 'round'
        c.fillStyle = '#C8322B'
        c.beginPath()
        c.moveTo(-118, -8)
        c.bezierCurveTo(-112, 70, -64, 98, -46, 102)
        c.lineTo(46, 102)
        c.bezierCurveTo(64, 98, 112, 70, 118, -8)
        c.fill()
        c.fillStyle = '#A32520'
        c.fillRect(-50, 100, 100, 14)
        c.strokeStyle = '#F4D9A0'
        c.lineWidth = 5
        for (let i = -3; i <= 3; i++) {
            const x = i * 31
            c.beginPath()
            c.moveTo(x - 11, 42 - Math.abs(i) * 3)
            c.lineTo(x - 11, 24 - Math.abs(i) * 2)
            c.lineTo(x + 10, 24 - Math.abs(i) * 2)
            c.lineTo(x + 10, 38 - Math.abs(i) * 2)
            c.lineTo(x - 2, 38 - Math.abs(i) * 2)
            c.stroke()
        }
        c.fillStyle = '#8E1F1B'
        oval(c, 0, -10, 120, 36)
        c.fill()
        c.fillStyle = '#F2D59B'
        oval(c, 0, -10, 110, 30)
        c.fill()
        c.strokeStyle = '#FFF0C4'
        c.lineWidth = 6
        for (let i = 0; i < 6; i++) {
            c.beginPath()
            c.moveTo(-86 + i * 9, -14 + i * 4)
            c.bezierCurveTo(-50, -26 + i * 5, -24, 8 + i * 2, 6 + i * 4, -6 + i * 4)
            c.stroke()
        }
        c.fillStyle = '#D98B62'
        oval(c, 44, -14, 38, 17, -0.1)
        c.fill()
        c.fillStyle = '#F3BE9C'
        oval(c, 42, -16, 28, 11, -0.1)
        c.fill()
        c.strokeStyle = '#D98B62'
        c.lineWidth = 3
        c.beginPath()
        c.arc(40, -16, 7, 0, 4.6)
        c.stroke()
        c.fillStyle = '#fff'
        oval(c, -14, -26, 23, 15)
        c.fill()
        c.fillStyle = '#F3A32B'
        oval(c, -13, -26, 12, 8)
        c.fill()
        c.fillStyle = '#4FA04C'
        for (let i = 0; i < 12; i++) {
            oval(c, -52 + rnd(i) * 50, -18 + rnd(i + 9) * 24, 6, 4, rnd(i) * 3)
            c.fill()
        }
        c.fillStyle = '#22382F'
        c.beginPath()
        c.moveTo(66, -26)
        c.lineTo(80, -86)
        c.lineTo(114, -76)
        c.lineTo(94, -16)
        c.fill()
        c.strokeStyle = '#8B5A2B'
        c.lineWidth = 8
        c.beginPath()
        c.moveTo(-126, -70)
        c.lineTo(20, -36)
        c.moveTo(-118, -90)
        c.lineTo(30, -44)
        c.stroke()
    },
    lantern(c) {
        c.fillStyle = '#2A2422'
        box(c, -46, -116, 92, 22, 6)
        c.fill()
        box(c, -46, 92, 92, 22, 6)
        c.fill()
        c.strokeStyle = '#2A2422'
        c.lineWidth = 6
        c.beginPath()
        c.arc(0, -120, 14, Math.PI, 0)
        c.stroke()
        const g = c.createRadialGradient(-6, 0, 10, 0, 0, 120)
        g.addColorStop(0, '#FF8A5C')
        g.addColorStop(0.5, '#E8412F')
        g.addColorStop(1, '#B62620')
        c.fillStyle = g
        c.beginPath()
        c.moveTo(-46, -96)
        c.bezierCurveTo(-104, -70, -104, 70, -46, 94)
        c.lineTo(46, 94)
        c.bezierCurveTo(104, 70, 104, -70, 46, -96)
        c.fill()
        c.strokeStyle = 'rgba(110,15,15,.35)'
        c.lineWidth = 3
        for (let i = -4; i <= 4; i++) {
            const w = 88 - Math.abs(i) ** 2 * 2.4
            c.beginPath()
            c.ellipse(0, i * 20, w, 7, 0, 0, Math.PI)
            c.stroke()
        }
        text(c, '美', 0, -4, { s: 62, w: 900, c: '#FFF3DC', al: 'center' })
        text(c, '食', 0, 62, { s: 62, w: 900, c: '#FFF3DC', al: 'center' })
    },
    onsen(c) {
        c.fillStyle = '#F7E3C2'
        c.beginPath()
        c.arc(0, 0, 122, 0, 7)
        c.fill()
        c.strokeStyle = '#D8452F'
        c.lineWidth = 6
        c.beginPath()
        c.arc(0, 0, 109, 0, 7)
        c.stroke()
        c.lineCap = 'round'
        c.lineWidth = 17
        c.beginPath()
        c.moveTo(-58, 8)
        c.bezierCurveTo(-96, 34, -62, 72, 0, 72)
        c.bezierCurveTo(62, 72, 96, 34, 58, 8)
        c.stroke()
        ;[
            [-32, 58],
            [0, 78],
            [32, 58],
        ].forEach(([x, h]) => {
            c.lineWidth = 14
            c.beginPath()
            c.moveTo(x, 34)
            c.bezierCurveTo(x - 24, 34 - h * 0.4, x + 24, 34 - h * 0.72, x, 34 - h * 1.25)
            c.stroke()
        })
    },
    torii(c) {
        // 石頭基座
        c.fillStyle = '#A9ADA6'
        for (const q of [-1, 1]) c.fillRect(q * 64 - 26, 68, 52, 24)
        c.fillStyle = '#8B908A'
        for (const q of [-1, 1]) c.fillRect(q * 64 - 26, 84, 52, 8)
        c.fillStyle = '#D9482F'
        c.strokeStyle = '#B4351F'
        c.lineWidth = 2
        const P = (q: Pt[]) => {
            c.beginPath()
            q.forEach((a, i) => (i ? c.lineTo(...a) : c.moveTo(...a)))
            c.closePath()
            c.fill()
            c.stroke()
        }
        P([
            [-74, 72],
            [-60, -60],
            [-42, -60],
            [-52, 72],
        ])
        P([
            [74, 72],
            [60, -60],
            [42, -60],
            [52, 72],
        ])
        P([
            [-88, -40],
            [88, -40],
            [88, -22],
            [-88, -22],
        ])
        P([
            [-122, -92],
            [122, -92],
            [108, -64],
            [-108, -64],
        ])
        P([
            [-12, -64],
            [12, -64],
            [12, -40],
            [-12, -40],
        ])
        c.fillStyle = '#5A4636'
        c.beginPath()
        c.moveTo(-124, -92)
        c.quadraticCurveTo(0, -84, 124, -92)
        c.lineTo(128, -106)
        c.quadraticCurveTo(0, -96, -128, -106)
        c.fill()
    },
    camera(c) {
        c.fillStyle = '#38434A'
        box(c, -112, -62, 224, 142, 20)
        c.fill()
        c.fillStyle = '#D8DEE0'
        box(c, -112, -62, 224, 44, [20, 20, 0, 0])
        c.fill()
        c.fillStyle = '#38434A'
        box(c, -42, -90, 84, 34, 8)
        c.fill()
        c.fillStyle = '#E4573D'
        box(c, 62, -78, 32, 18, 5)
        c.fill()
        c.fillStyle = '#1E262B'
        c.beginPath()
        c.arc(0, 16, 56, 0, 7)
        c.fill()
        c.fillStyle = '#5C6C75'
        c.beginPath()
        c.arc(0, 16, 46, 0, 7)
        c.fill()
        const g = c.createRadialGradient(-12, 4, 4, 0, 16, 36)
        g.addColorStop(0, '#9ED6F0')
        g.addColorStop(0.5, '#2D6B93')
        g.addColorStop(1, '#12293A')
        c.fillStyle = g
        c.beginPath()
        c.arc(0, 16, 35, 0, 7)
        c.fill()
        c.fillStyle = 'rgba(255,255,255,.8)'
        oval(c, -13, 2, 9, 6, -0.6)
        c.fill()
        c.fillStyle = '#F5C945'
        c.beginPath()
        c.arc(-84, -40, 9, 0, 7)
        c.fill()
    },
    plane(c) {
        c.rotate(-0.35)
        c.fillStyle = '#F4F6F7'
        c.beginPath()
        c.moveTo(124, 0)
        c.quadraticCurveTo(96, -24, 40, -22)
        c.lineTo(-96, -18)
        c.quadraticCurveTo(-124, -4, -96, 16)
        c.lineTo(50, 20)
        c.quadraticCurveTo(110, 18, 124, 0)
        c.fill()
        c.fillStyle = '#2A6FB0'
        c.beginPath()
        c.moveTo(-76, -16)
        c.lineTo(-122, -76)
        c.lineTo(-92, -76)
        c.lineTo(-32, -18)
        c.fill()
        c.beginPath()
        c.moveTo(28, 6)
        c.lineTo(-52, 86)
        c.lineTo(-22, 86)
        c.lineTo(66, 8)
        c.fill()
        c.fillStyle = '#7FB2DB'
        c.beginPath()
        c.moveTo(24, -20)
        c.lineTo(-20, -72)
        c.lineTo(2, -72)
        c.lineTo(58, -20)
        c.fill()
        c.fillStyle = '#38566E'
        for (let i = 0; i < 8; i++) {
            c.beginPath()
            c.arc(-60 + i * 18, -5, 4.6, 0, 7)
            c.fill()
        }
        c.beginPath()
        c.moveTo(92, -13)
        c.lineTo(108, -7)
        c.lineTo(88, -5)
        c.fill()
    },
    sushi(c) {
        const one = (x: number, y: number, top: string, stripe: string) => {
            fill(c, '#FBFAF4', () => box(c, x - 58, y - 4, 116, 46, 22))
            c.fillStyle = '#E3E0D2'
            for (let i = 0; i < 9; i++) { oval(c, x - 46 + i * 11.5, y + 22 + (i % 3) * 5, 5, 2.6, i); c.fill() }
            fill(c, top, () => { c.beginPath(); c.moveTo(x - 70, y + 12); c.quadraticCurveTo(x - 62, y - 38, x, y - 40); c.quadraticCurveTo(x + 62, y - 38, x + 70, y + 12); c.quadraticCurveTo(x, y - 8, x - 70, y + 12) })
            c.strokeStyle = stripe
            c.lineWidth = 5
            for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x + i * 24 - 8, y - 34 + Math.abs(i) * 5); c.lineTo(x + i * 24 + 6, y - 4 + Math.abs(i) * 2); c.stroke() }
        }
        fill(c, '#8A5A35', () => box(c, -124, 62, 248, 20, 5))
        fill(c, '#6B4326', () => { c.beginPath(); c.rect(-96, 82, 26, 24); c.rect(70, 82, 26, 24) })
        one(-52, 22, '#F0805A', '#FBC4A8')
        one(58, 22, '#D8433C', '#F0857A')
        one(4, -52, '#F5C64B', '#FBE39A')
        fill(c, '#1F3A33', () => c.fillRect(-10, -92, 26, 80))
    },
    coffee(c) {
        steam(c, [-34, 4, 40], -52)
        fill(c, '#E9DFCB', () => oval(c, 0, 96, 122, 20))
        fill(c, '#CFC2A8', () => oval(c, 0, 92, 84, 11))
        c.strokeStyle = '#F7F1E3'
        c.lineWidth = 17
        c.beginPath()
        c.arc(92, 24, 33, -1.7, 1.9)
        c.stroke()
        fill(c, '#F7F1E3', () => { c.beginPath(); c.moveTo(-92, -26); c.bezierCurveTo(-92, 58, -58, 92, -34, 94); c.lineTo(34, 94); c.bezierCurveTo(58, 92, 92, 58, 92, -26) })
        fill(c, '#2F7F86', () => { c.beginPath(); c.moveTo(-88, 14); c.lineTo(88, 14); c.lineTo(83, 34); c.lineTo(-83, 34) })
        fill(c, '#E2D7C0', () => oval(c, 0, -26, 92, 24))
        fill(c, '#6B4026', () => oval(c, 0, -24, 80, 17))
        fill(c, '#EED9B4', () => { c.beginPath(); c.moveTo(0, -12); c.bezierCurveTo(-40, -22, -22, -38, 0, -28); c.bezierCurveTo(22, -38, 40, -22, 0, -12) })
    },
    temple(c) {
        fill(c, '#B9B3A5', () => { c.beginPath(); c.rect(-116, 88, 232, 16); c.rect(-100, 74, 200, 14) })
        fill(c, '#F3E7CF', () => c.fillRect(-82, -4, 164, 78))
        fill(c, '#B23A2E', () => { c.beginPath(); for (const x of [-86, -46, -8, 30, 70]) c.rect(x, -4, 16, 78); c.rect(-90, -6, 180, 12) })
        fill(c, '#5B3A2A', () => c.fillRect(-24, 22, 48, 52))
        const roof = (y: number, w: number, h: number) => {
            fill(c, '#3E5560', () => { c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(-w * 0.62, y - h * 0.3, -w * 0.5, y - h); c.lineTo(w * 0.5, y - h); c.quadraticCurveTo(w * 0.62, y - h * 0.3, w, y); c.quadraticCurveTo(0, y - 9, -w, y) })
            fill(c, '#D9A441', () => c.fillRect(-w * 0.5, y - h - 6, w, 8))
        }
        roof(-2, 128, 46)
        fill(c, '#F3E7CF', () => c.fillRect(-46, -76, 92, 28))
        fill(c, '#B23A2E', () => { c.beginPath(); for (const x of [-46, -8, 30]) c.rect(x, -76, 14, 28) })
        roof(-72, 92, 40)
    },
    castle(c) {
        fill(c, '#8B948F', () => { c.beginPath(); c.moveTo(-118, 108); c.quadraticCurveTo(-92, 74, -84, 38); c.lineTo(84, 38); c.quadraticCurveTo(92, 74, 118, 108) })
        c.strokeStyle = '#6B7571'
        c.lineWidth = 3
        for (let i = 0; i < 4; i++) for (let j = -3; j <= 3; j++) { c.beginPath(); c.moveTo(j * 27 + (i % 2) * 13 - 12, 52 + i * 15); c.lineTo(Math.min(84 + i * 6, j * 27 + (i % 2) * 13 + 11), 52 + i * 15); c.stroke() }
        const tier = (y: number, w: number, h: number, r: number) => {
            fill(c, '#FBFAF5', () => c.fillRect(-w, y - h, w * 2, h))
            fill(c, '#33434B', () => { c.beginPath(); for (let x = -w + 14; x < w - 10; x += 26) c.rect(x, y - h * 0.62, 12, h * 0.36) })
            fill(c, '#3C5A63', () => { c.beginPath(); c.moveTo(-w - 26, y - h + 5); c.quadraticCurveTo(-w, y - h - 6, -w + 16, y - h - r); c.lineTo(w - 16, y - h - r); c.quadraticCurveTo(w, y - h - 6, w + 26, y - h + 5) })
        }
        tier(38, 80, 40, 20)
        tier(-20, 58, 36, 20)
        tier(-74, 38, 32, 26)
        fill(c, '#FBFAF5', () => { c.beginPath(); c.moveTo(-24, -2); c.lineTo(0, -28); c.lineTo(24, -2) })
        fill(c, '#E0A93B', () => { c.beginPath(); c.moveTo(-26, -130); c.lineTo(-18, -146); c.lineTo(-12, -130); c.moveTo(26, -130); c.lineTo(18, -146); c.lineTo(12, -130) })
    },
    tower(c) {
        c.strokeStyle = '#D9482F'
        c.lineJoin = 'round'
        const leg = (s: number) => { c.lineWidth = 15; c.beginPath(); c.moveTo(s * 78, 110); c.quadraticCurveTo(s * 26, 30, s * 11, -88); c.stroke() }
        leg(-1)
        leg(1)
        c.lineWidth = 6
        for (const [y, w] of [[84, 58], [52, 43], [6, 28], [-50, 16]]) { c.beginPath(); c.moveTo(-w, y); c.lineTo(w * 0.72, y - 26); c.moveTo(w, y); c.lineTo(-w * 0.72, y - 26); c.stroke() }
        fill(c, '#FBF6EA', () => { box(c, -50, 12, 100, 24, 5) })
        fill(c, '#D9482F', () => c.fillRect(-50, 30, 100, 7))
        fill(c, '#3E5A66', () => { c.beginPath(); for (let i = 0; i < 6; i++) c.rect(-42 + i * 15, 17, 9, 9) })
        fill(c, '#FBF6EA', () => box(c, -27, -84, 54, 18, 5))
        fill(c, '#D9482F', () => { c.beginPath(); c.moveTo(-11, -84); c.lineTo(-3, -146); c.lineTo(3, -146); c.lineTo(11, -84) })
        c.lineWidth = 10
        c.beginPath()
        c.arc(0, 118, 42, Math.PI * 1.08, Math.PI * 1.92)
        c.stroke()
    },
    wave(c) {
        fill(c, '#F6D98A', () => { c.beginPath(); c.arc(38, -40, 58, 0, TAU) })
        fill(c, '#2F7FA6', () => { c.beginPath(); c.moveTo(-124, 96); c.bezierCurveTo(-118, -20, -62, -102, 34, -84); c.bezierCurveTo(82, -72, 92, -28, 62, -14); c.bezierCurveTo(60, -42, 22, -50, 6, -16); c.bezierCurveTo(-12, 36, 50, 66, 124, 40); c.lineTo(118, 96) })
        fill(c, '#5FB0CB', () => { c.beginPath(); c.moveTo(-96, 96); c.bezierCurveTo(-92, 20, -52, -46, 6, -58); c.bezierCurveTo(-32, -26, -38, 40, 20, 72); c.bezierCurveTo(56, 90, 96, 84, 120, 70); c.lineTo(118, 96) })
        fill(c, '#FBFDFC', () => { c.beginPath(); for (const [x, y, r] of [[62, -18, 13], [82, -34, 14], [82, -58, 15], [60, -78, 15], [34, -86, 14], [6, -84, 12], [44, -26, 9]]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU) } })
        c.strokeStyle = '#FBFDFC'
        c.lineWidth = 6
        c.lineCap = 'round'
        for (const y of [74, 90]) { c.beginPath(); c.moveTo(-40, y); c.quadraticCurveTo(0, y + 12, 52, y + 4); c.stroke() }
    },
    fish(c) {
        fill(c, '#F2A33C', () => { c.beginPath(); c.moveTo(62, 0); c.lineTo(122, -52); c.quadraticCurveTo(106, 0, 122, 52); c.closePath() })
        fill(c, '#D97F22', () => { c.beginPath(); c.moveTo(-34, -48); c.quadraticCurveTo(6, -96, 52, -36); c.moveTo(-20, 48); c.quadraticCurveTo(8, 88, 40, 38) })
        fill(c, '#F2A33C', () => { c.beginPath(); c.moveTo(-118, 4); c.bezierCurveTo(-88, -74, 30, -74, 76, 0); c.bezierCurveTo(30, 74, -88, 74, -118, 4) })
        fill(c, '#FDF8EC', () => { c.beginPath(); c.moveTo(-54, -47); c.quadraticCurveTo(-28, 0, -54, 48); c.lineTo(-26, 55); c.quadraticCurveTo(0, 0, -26, -55); c.moveTo(24, -41); c.quadraticCurveTo(42, 0, 24, 42); c.lineTo(46, 29); c.quadraticCurveTo(58, 0, 46, -29) })
        fill(c, '#FFFFFF', () => { c.beginPath(); c.arc(-78, -12, 13, 0, TAU) })
        fill(c, '#23303A', () => { c.beginPath(); c.arc(-80, -11, 7, 0, TAU) })
        c.strokeStyle = '#6FB7CF'
        c.lineWidth = 6
        for (const [x, y, r] of [[-124, -58, 11], [-104, -88, 7], [-134, -90, 5]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke() }
    },
    paw(c) {
        fill(c, '#8A5B3C', () => { c.beginPath(); c.moveTo(0, -10); c.bezierCurveTo(46, -10, 92, 44, 72, 82); c.bezierCurveTo(54, 112, 22, 88, 0, 88); c.bezierCurveTo(-22, 88, -54, 112, -72, 82); c.bezierCurveTo(-92, 44, -46, -10, 0, -10) })
        for (const [x, y, r] of [[-88, -6, -0.45], [-36, -62, -0.15], [36, -62, 0.15], [88, -6, 0.45]]) fill(c, '#8A5B3C', () => oval(c, x, y, 25, 35, r))
        for (const [x, y, r] of [[-88, -4, -0.45], [-36, -60, -0.15], [36, -60, 0.15], [88, -4, 0.45]]) fill(c, '#F0B8A4', () => oval(c, x, y, 13, 20, r))
        fill(c, '#F0B8A4', () => { c.beginPath(); c.moveTo(0, 16); c.bezierCurveTo(26, 16, 54, 48, 42, 68); c.bezierCurveTo(30, 82, 12, 66, 0, 66); c.bezierCurveTo(-12, 66, -30, 82, -42, 68); c.bezierCurveTo(-54, 48, -26, 16, 0, 16) })
    },
    bag(c) {
        c.lineWidth = 9
        c.strokeStyle = '#A9412F'
        c.beginPath()
        c.moveTo(-34, -48)
        c.bezierCurveTo(-34, -118, 34, -118, 34, -48)
        c.stroke()
        fill(c, '#E2604A', () => { c.beginPath(); c.moveTo(-76, -52); c.lineTo(76, -52); c.lineTo(88, 104); c.lineTo(-88, 104) })
        fill(c, '#C54B38', () => { c.beginPath(); c.moveTo(48, -52); c.lineTo(76, -52); c.lineTo(88, 104); c.lineTo(50, 104) })
        fill(c, '#FBEFD8', () => { c.beginPath(); c.arc(-16, 32, 38, 0, TAU) })
        c.strokeStyle = '#E2604A'
        c.lineWidth = 7
        c.lineCap = 'round'
        c.beginPath()
        c.arc(-16, 34, 17, 0.3, Math.PI - 0.3)
        c.stroke()
        fill(c, '#E2604A', () => { c.beginPath(); c.arc(-28, 22, 5, 0, TAU); c.arc(-4, 22, 5, 0, TAU) })
        c.strokeStyle = '#7C2F22'
        c.lineWidth = 8
        c.beginPath()
        c.moveTo(-40, -30)
        c.bezierCurveTo(-40, -96, 28, -96, 28, -30)
        c.stroke()
    },
    mountain(c) {
        fill(c, '#F4B95A', () => { c.beginPath(); c.arc(66, -52, 34, 0, TAU) })
        fill(c, '#4F7F95', () => { c.beginPath(); c.moveTo(-126, 78); c.lineTo(-28, -92); c.quadraticCurveTo(-14, -104, 0, -92); c.lineTo(104, 78) })
        fill(c, '#FBFCFA', () => { c.beginPath(); c.moveTo(-60, -36); c.lineTo(-28, -92); c.quadraticCurveTo(-14, -104, 0, -92); c.lineTo(35, -34); c.lineTo(16, -46); c.lineTo(4, -26); c.lineTo(-14, -48); c.lineTo(-32, -26); c.lineTo(-42, -44) })
        fill(c, '#3C7A58', () => { c.beginPath(); c.moveTo(-130, 92); c.quadraticCurveTo(-60, 34, 10, 72); c.quadraticCurveTo(70, 30, 130, 88); c.lineTo(126, 104); c.lineTo(-126, 104) })
        fill(c, '#28583F', () => { c.beginPath(); for (const [x, y, s] of [[-86, 92, 1], [-56, 98, 0.8], [64, 92, 1.1], [94, 98, 0.8]]) { c.moveTo(x, y - 52 * s); c.lineTo(x + 19 * s, y); c.lineTo(x - 19 * s, y) } })
    },
    flower(c) {
        fill(c, '#5E9A5C', () => { c.beginPath(); c.moveTo(-4, 40); c.quadraticCurveTo(-14, 92, -6, 126); c.lineTo(6, 126); c.quadraticCurveTo(-2, 92, 8, 40); c.moveTo(2, 100); c.quadraticCurveTo(40, 58, 82, 72); c.quadraticCurveTo(52, 112, 2, 110) })
        for (let i = 0; i < 5; i++) {
            const a = (i / 5) * TAU - Math.PI / 2
            c.save()
            c.translate(0, -28)
            c.rotate(a + Math.PI / 2)
            fill(c, '#F3A9BF', () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-52, -26, -44, -92, -12, -94); c.lineTo(0, -80); c.lineTo(12, -94); c.bezierCurveTo(44, -92, 52, -26, 0, 0) })
            c.strokeStyle = '#D9708F'
            c.lineWidth = 4
            c.beginPath()
            c.moveTo(0, -14)
            c.lineTo(0, -46)
            c.stroke()
            c.restore()
        }
        fill(c, '#F6D05E', () => { c.beginPath(); c.arc(0, -28, 14, 0, TAU) })
    },
    ticket(c) {
        c.rotate(-0.12)
        fill(c, '#F3C75A', () => { c.beginPath(); c.moveTo(-122, -62); c.lineTo(122, -62); c.lineTo(122, -18); c.arc(122, 0, 18, -Math.PI / 2, Math.PI / 2, true); c.lineTo(122, 62); c.lineTo(-122, 62); c.lineTo(-122, 18); c.arc(-122, 0, 18, Math.PI / 2, -Math.PI / 2, true) })
        c.strokeStyle = '#9A6A12'
        c.lineWidth = 4
        c.setLineDash([9, 8])
        c.beginPath()
        c.moveTo(58, -56)
        c.lineTo(58, 56)
        c.stroke()
        c.setLineDash([])
        text(c, '乘車券', -26, 0, { s: 46, w: 900, c: '#3B2A10', al: 'center' })
        text(c, '出發 → 旅行', -26, 40, { s: 24, w: 700, c: '#6B4A12', al: 'center' })
        fill(c, '#C9302C', () => { c.beginPath(); c.arc(88, 0, 17, 0, TAU) })
    },
    suitcase(c) {
        c.strokeStyle = '#5B4030'
        c.lineWidth = 12
        box(c, -36, -106, 72, 50, 14)
        c.stroke()
        fill(c, '#B9743F', () => box(c, -116, -70, 232, 164, 20))
        fill(c, '#9B5C2E', () => { c.beginPath(); c.rect(-74, -70, 22, 164); c.rect(52, -70, 22, 164) })
        fill(c, '#E9C069', () => { c.beginPath(); c.rect(-78, -22, 30, 20); c.rect(48, -22, 30, 20) })
        fill(c, '#F7EDD8', () => { c.beginPath(); c.arc(0, 6, 33, 0, TAU) })
        fill(c, '#2F7F86', () => { c.beginPath(); c.moveTo(-22, 18); c.lineTo(-4, -12); c.lineTo(8, 6); c.lineTo(14, -2); c.lineTo(24, 18) })
        fill(c, '#D9482F', () => box(c, 80, 30, 26, 44, 4))
        fill(c, '#3E2B20', () => { c.beginPath(); c.arc(-90, 98, 11, 0, TAU); c.arc(90, 98, 11, 0, TAU) })
    },
}

const cache = new Map<string, HTMLCanvasElement>()
const SIZE = 360

/** 把圖描上白邊做成貼紙；同一個 key 只做一次 */
export function stickerImage(key: string, draw: (c: Ctx) => void): HTMLCanvasElement {
    const hit = cache.get(key)
    if (hit) return hit
    const [art, q] = newCanvas(SIZE, SIZE)
    q.translate(SIZE / 2, SIZE / 2)
    draw(q)
    const [el, u] = newCanvas(SIZE, SIZE)
    for (let i = 0; i < 96; i++) u.drawImage(art, Math.cos((i / 96) * TAU) * 13, Math.sin((i / 96) * TAU) * 13)
    u.globalCompositeOperation = 'source-in'
    u.fillStyle = '#fff'
    u.fillRect(0, 0, SIZE, SIZE)
    u.globalCompositeOperation = 'source-over'
    u.drawImage(art, 0, 0)
    // 貼紙表面淡淡的反光
    u.globalCompositeOperation = 'source-atop'
    const g = u.createLinearGradient(60, 60, 280, 300)
    g.addColorStop(0, 'rgba(255,255,255,.28)')
    g.addColorStop(0.42, 'rgba(255,255,255,.05)')
    g.addColorStop(0.43, 'rgba(255,255,255,0)')
    g.addColorStop(1, 'rgba(0,0,0,.05)')
    u.fillStyle = g
    u.fillRect(0, 0, SIZE, SIZE)
    cache.set(key, el)
    return el
}

export function sticker(c: Ctx, x: number, y: number, rot: number, s: number, im: HTMLCanvasElement) {
    at(c, x, y, rot, s, () => {
        shadow(c, 'rgba(2,22,20,.42)', 9, 3, 6)
        c.drawImage(im, -SIZE / 2, -SIZE / 2)
    })
}
