import { describe, it, expect } from 'vitest'
import { MAP_STYLES, DEFAULT_MAP_STYLE, getMapStyle } from '../mapTiles'

describe('mapTiles', () => {
  it('未設定或不認得的樣式回到預設樣式', () => {
    expect(getMapStyle(undefined).id).toBe(DEFAULT_MAP_STYLE)
    expect(getMapStyle('carto-light').id).toBe(DEFAULT_MAP_STYLE)
  })

  it('每種樣式都有圖磚網址與來源標示，且不需要 API Key', () => {
    for (const style of MAP_STYLES) {
      expect(style.layers.length).toBeGreaterThan(0)
      expect(style.layers[0]!.options.attribution).toBeTruthy()
      for (const layer of style.layers) {
        expect(layer.url).toMatch(/\{z\}.*\{(x|y)\}/)
        expect(layer.url).not.toMatch(/cartocdn|api_?key/i)
      }
    }
  })

  it('樣式 id 不重複', () => {
    const ids = MAP_STYLES.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
