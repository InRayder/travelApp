import { afterEach, expect, it, vi } from 'vitest'
import L from 'leaflet'
import { addMetroLayer } from '../metroLayer'
import { addBaseLayers } from '../mapTiles'

const makeMap = () => {
    const el = document.createElement('div')
    // jsdom 量不到大小，給一個固定的畫面
    Object.defineProperties(el, { clientWidth: { value: 400 }, clientHeight: { value: 400 } })
    document.body.append(el)
    return L.map(el, { zoomAnimation: false, fadeAnimation: false })
}

afterEach(() => { document.body.innerHTML = '' })

it('彩色路網出現時才標記，離開那個城市或縮小就拿掉', async () => {
    const map = makeMap().setView([33.59, 130.41], 13)
    addMetroLayer(map)
    const on = () => map.getContainer().classList.contains('metro-on')
    await vi.waitFor(() => expect(on()).toBe(true))
    map.setView([33.59, 130.41], 8)
    await vi.waitFor(() => expect(on()).toBe(false))
    map.setView([33.59, 130.41], 13)
    await vi.waitFor(() => expect(on()).toBe(true))
    map.setView([38.26, 140.87], 13)
    await vi.waitFor(() => expect(on()).toBe(false))
})

it('底圖換樣式時，記下現在是哪一種', () => {
    const map = makeMap().setView([33.59, 130.41], 13)
    addBaseLayers(map, 'osm')
    expect(map.getContainer().dataset.base).toBe('osm')
})
