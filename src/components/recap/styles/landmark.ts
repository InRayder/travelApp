/** 把 AI 給的景點圖形（只有座標和顏色編號，見 utils/landmarkShapes.ts）畫到 canvas，畫在 200×200 的框裡 */
import { LANDMARK_COLORS, type Landmark, type LandmarkShape } from '../../../utils/landmarkShapes'
import type { CardData } from '../recapCardDraw'
import type { Ctx } from './kit'

export const landmarkOf = (d: CardData, day: number): Landmark | undefined => d.landmarks?.find(l => l.day === day)

export function drawLandmark(c: Ctx, shapes: LandmarkShape[], colorOf: (i: number) => string = i => LANDMARK_COLORS[i].hex) {
    for (const s of shapes) {
        c.fillStyle = colorOf(s.c)
        c.beginPath()
        if (s.t === 'poly') for (let i = 0; i < s.p.length; i += 2) c.lineTo(s.p[i], s.p[i + 1])
        else if (s.t === 'rect') c.rect(s.p[0], s.p[1], s.p[2], s.p[3])
        else c.ellipse(s.p[0], s.p[1], s.p[2], s.p[3], 0, 0, Math.PI * 2)
        c.fill()
    }
}

/** 選項裡的小預覽圖 */
export function landmarkPicture(l: Landmark, px = 200): string {
    const el = document.createElement('canvas')
    el.width = el.height = px
    const c = el.getContext('2d')
    if (!c) return ''
    c.scale(px / 200, px / 200)
    drawLandmark(c, l.shapes)
    return el.toDataURL()
}
