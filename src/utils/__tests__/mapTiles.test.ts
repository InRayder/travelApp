import { describe, it, expect } from 'vitest'
import { MAP_STYLES, DEFAULT_MAP_STYLE, getMapStyle, localizeLabels, showSubway } from '../mapTiles'

describe('mapTiles', () => {
  it('未設定或已移除的舊樣式回到預設樣式', () => {
    expect(getMapStyle(undefined).id).toBe(DEFAULT_MAP_STYLE)
    expect(getMapStyle('esri-gray').id).toBe(DEFAULT_MAP_STYLE)
    expect(getMapStyle('osm').id).toBe('osm')
  })

  it('預設樣式是向量地圖，且都不用 API Key', () => {
    expect(getMapStyle(DEFAULT_MAP_STYLE).vectorStyleUrl).toMatch(/^https:\/\/tiles\.openfreemap\.org\//)
    for (const style of MAP_STYLES) {
      expect(style.vectorStyleUrl ?? '').not.toMatch(/cartocdn|api_?key|token/i)
      expect(style.swatch.land).toMatch(/^#/)
    }
  })

  it('樣式 id 不重複', () => {
    const ids = MAP_STYLES.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('地名改成只顯示當地名稱，道路編號不動', () => {
    const style = localizeLabels({
      layers: [
        { id: 'place', layout: { 'text-field': ['case', ['has', 'name:nonlatin'], ['concat', ['get', 'name:latin'], ' ', ['get', 'name:nonlatin']], ['get', 'name']] } },
        { id: 'shield', layout: { 'text-field': ['to-string', ['get', 'ref']] } },
        { id: 'fill', paint: {} }
      ]
    })
    expect((style.layers[0] as any).layout['text-field']).toEqual(['coalesce', ['get', 'name'], ['get', 'name_en']])
    expect((style.layers[1] as any).layout['text-field']).toEqual(['to-string', ['get', 'ref']])
  })

  it('補上地下的捷運：線在地名下面、車站在最上面，有彩色路網的範圍只留淡灰線', () => {
    const style = showSubway({
      layers: [
        { id: 'road', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation' },
        { id: 'place', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place' }
      ]
    }, [[33, 130, 34, 131]])
    expect(style.layers.map((l: any) => l.id)).toEqual(['road', 'subway-covered', 'subway-casing', 'subway', 'place', 'subway-station', 'subway-station-name'])
    for (const l of style.layers.filter((l: any) => l.id.startsWith('subway')) as any[]) {
      expect(l.source).toBe('openmaptiles')
      expect(JSON.stringify(l.filter)).toContain('within')
      expect(JSON.stringify(l.filter)).not.toContain('brunnel')
    }
  })

  it('沒有道路圖層的樣式不動', () => {
    expect(showSubway({ layers: [{ id: 'bg', type: 'background' }] }).layers).toHaveLength(1)
  })
})
