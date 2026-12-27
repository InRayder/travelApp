import { describe, expect, it } from 'vitest'
import { fitPaddingIn, type Padding } from './mapPadding'

const LEFT_CARD: Padding = [90, 60, 60, 460]
const PORTRAIT: Padding = [210, 90, 660, 50]

describe('fitPaddingIn：地圖對焦的留白', () => {
  it('放得下就照原本的', () => {
    expect(fitPaddingIn({ x: 700, y: 820 }, LEFT_CARD)).toEqual(LEFT_CARD)
    expect(fitPaddingIn({ x: 820, y: 1180 }, PORTRAIT)).toEqual(PORTRAIT)
  })
  it('iPhone Duo 打開橫拿：左邊放不下卡片，改讓開下面', () => {
    const [t, r, b, l] = fitPaddingIn({ x: 472, y: 585 }, LEFT_CARD)
    expect(l).toBeLessThan(60)
    expect(b).toBeGreaterThan(585 * 0.55)
    expect(472 - l - r).toBeGreaterThanOrEqual(120)
    expect(585 - t - b).toBeGreaterThanOrEqual(120)
  })
  it.each([[300, 200], [544, 768], [768, 800], [100, 90]])('%i×%i 也不會比地圖大', (x, y) => {
    for (const pad of [LEFT_CARD, PORTRAIT]) {
      const [t, r, b, l] = fitPaddingIn({ x, y }, pad)
      expect(l + r).toBeLessThan(x)
      expect(t + b).toBeLessThan(y)
    }
  })
  it('地圖還沒有大小時不動它', () => { expect(fitPaddingIn({ x: 0, y: 0 }, LEFT_CARD)).toEqual(LEFT_CARD) })
})
