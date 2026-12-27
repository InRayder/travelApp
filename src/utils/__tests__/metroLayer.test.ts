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

it('到了有資料的城市才畫路網，縮小就收掉；底圖只在有要搭的捷運時淡下來', async () => {
    const map = makeMap().setView([33.59, 130.41], 13)
    const metro = addMetroLayer(map)
    const tracks = () => map.getPane('metro')!.querySelectorAll('path').length
    const faded = () => map.getContainer().classList.contains('metro-ride-on')
    await vi.waitFor(() => expect(tracks()).toBeGreaterThan(5))
    expect(faded()).toBe(false)
    metro.hasRide(true)
    expect(faded()).toBe(true)
    metro.hasRide(false)
    expect(faded()).toBe(false)
    map.setView([33.59, 130.41], 8)
    await vi.waitFor(() => expect(tracks()).toBe(0))
})

it('底圖換樣式時，記下現在是哪一種', () => {
    const map = makeMap().setView([33.59, 130.41], 13)
    addBaseLayers(map, 'osm')
    expect(map.getContainer().dataset.base).toBe('osm')
})
