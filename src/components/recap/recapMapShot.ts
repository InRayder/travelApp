/**
 * 把真的地圖（OpenFreeMap 向量地圖）畫成一張圖，給回顧圖卡當底圖。
 *
 * 做法：在畫面外放一個看不到的 MapLibre 地圖，縮放到整趟所有地點，等圖磚畫完（idle）後
 * 把 WebGL 畫布複製下來，同時用地圖自己的投影算出每個地點在圖上的位置，路線才會剛好疊在對的地方。
 * 載不到（沒網路、不支援 WebGL、超過時間）就回傳 null，圖卡改畫簡單的路線線條。
 */
import { loadMaplibre, loadStyle, OPENFREEMAP_STYLE } from '../../utils/mapTiles'
import type { Pt } from '../../utils/recapCards'

export interface MapShot {
    image: HTMLCanvasElement
    /** 每天的地點在圖上的位置（以圖的左上角為原點、圖卡的像素） */
    routes: Pt[][]
}

type LatLng = { lat?: number; lng?: number }

/** w、h 是圖卡上的像素（1080 寬的座標） */
export async function renderMapShot(days: LatLng[][], w: number, h: number, style: 'positron' | 'dark', timeoutMs = 10_000): Promise<MapShot | null> {
    const pts = days.flat().filter(p => p.lat != null && p.lng != null) as Array<{ lat: number; lng: number }>
    if (!pts.length || typeof document === 'undefined') return null
    const ratio = 2
    const box = document.createElement('div')
    box.style.cssText = `position:fixed;left:-10000px;top:0;width:${w / ratio}px;height:${h / ratio}px;pointer-events:none;`
    document.body.appendChild(box)
    let map: any = null
    try {
        const [[ml], glStyle] = await Promise.all([loadMaplibre(), loadStyle(`${OPENFREEMAP_STYLE}/${style}`)])
        const maplibre: any = (ml as any).default || ml
        const lngs = pts.map(p => p.lng), lats = pts.map(p => p.lat)
        map = new maplibre.Map({
            container: box, style: glStyle, interactive: false, attributionControl: false,
            preserveDrawingBuffer: true, pixelRatio: ratio, fadeDuration: 0,
            bounds: [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
            fitBoundsOptions: { padding: Math.round(Math.min(w, h) / ratio * 0.14), maxZoom: 13 },
        })
        const ok = await new Promise<boolean>(resolve => {
            const timer = setTimeout(() => resolve(false), timeoutMs)
            map.once('idle', () => { clearTimeout(timer); resolve(true) })
            map.on('error', () => { /* 個別圖磚失敗不中斷，等 idle 或逾時 */ })
        })
        if (!ok) return null
        const src: HTMLCanvasElement = map.getCanvas()
        const image = document.createElement('canvas')
        image.width = w
        image.height = h
        image.getContext('2d')!.drawImage(src, 0, 0, w, h)
        const routes = days.map(d => d
            .filter(p => p.lat != null && p.lng != null)
            .map(p => { const q = map.project([p.lng, p.lat]); return { x: q.x * ratio, y: q.y * ratio } }))
        return { image, routes }
    } catch (e) {
        console.warn('圖卡地圖畫不出來，改用簡單路線', e)
        return null
    } finally {
        try { map?.remove() } catch { /* 忽略 */ }
        box.remove()
    }
}
