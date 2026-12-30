/** 「桌上拼貼」「一條鐵路」：選到才載入，字型也在這時候才抓 */
import { CARD_SIZES, type CardSize, type CardSpec, type CardTheme } from '../../../utils/recapCards'
import { tripMood } from '../../../utils/recapScene'
import type { CardData } from '../recapCardDraw'
import { drawCollageCard, drawCollageFrame } from './collage'
import { newCanvas, W, type Ctx, type Stage } from './kit'
import { drawRailCard, drawRailFrame } from './railway'

const STYLES = {
    collage: { card: drawCollageCard, frame: drawCollageFrame },
    railway: { card: drawRailCard, frame: drawRailFrame },
}

/** 介面上固定會寫的字 */
const UI = '0123456789¥$€£₩NT,.%（）/–—、，。！「」…月日一二三四五六天第公里個地方篇日記張照片共路走了去這趟的旅程回顧小結獎項大家最愛說讚踩雷美食乘車券出發比預算少花超平均每人快半以上就佔四成多還有MVP篇拍寫玩數下站換你出發趟用排'

/** 把這趟會用到的字先載好；抓不到就用系統字型，圖卡照樣產生 */
export async function loadArtFonts(theme: CardTheme, content: unknown, timeoutMs = 12_000): Promise<void> {
    if (!theme.art || typeof document === 'undefined' || !document.fonts) return
    const sample = [...new Set(UI + JSON.stringify(content))].join('')
    const fonts = async () => {
        const list = theme.art === 'collage' ? ['700 40px "LXGW WenKai TC"'] : ['400 40px "LXGW Marker Gothic"']
        await Promise.all([
            theme.art === 'collage' ? import('@fontsource/lxgw-wenkai-tc/700.css') : import('@fontsource/lxgw-marker-gothic/400.css'),
            import('@fontsource/barlow-condensed/latin-600.css'),
            import('@fontsource/barlow-condensed/latin-800.css'),
        ])
        await Promise.all([...list, '600 40px "Barlow Condensed"', '800 40px "Barlow Condensed"'].map(f => document.fonts.load(f, sample)))
    }
    await Promise.race([fonts().catch(e => console.warn('圖卡字型載入失敗，改用系統字型', e)), new Promise(r => setTimeout(r, timeoutMs))])
}

const stage = (cards: CardSpec[], size: CardSize, d: CardData, theme: CardTheme, sec = 4): Stage =>
    ({ cards, h: CARD_SIZES[size].h, d, theme, mood: tripMood(d.recap), sec })

/** 畫一疊裡的第 i 張 */
export function renderArtCard(cards: CardSpec[], i: number, size: CardSize, d: CardData, theme: CardTheme, scale = 1): HTMLCanvasElement {
    const st = stage(cards, size, d, theme)
    const [el, c] = newCanvas(Math.round(W * scale), Math.round(st.h * scale))
    c.scale(scale, scale)
    STYLES[theme.art!].card(c, st, i)
    return el
}

/** 影片用：回傳「畫第 t 秒」的函式（座標 1080×1920） */
export function artFrames(cards: CardSpec[], d: CardData, theme: CardTheme, sec: number): (c: Ctx, t: number) => void {
    const st = stage(cards, 'story', d, theme, sec)
    return (c, t) => STYLES[theme.art!].frame(c, st, t)
}
