import L from 'leaflet'
import { rideLabel, type MetroRide, type MetroStation, type Pt } from './metro'
import { escapeHtml } from './escapeHtml'

/** 手指點了會出現小卡，不用再跳說明擋住地圖；滑鼠停在線上才需要 */
export const canHover = () => !window.matchMedia || window.matchMedia('(hover: hover)').matches

export interface Box { x: number; y: number; w: number; h: number }

const hit = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h
/** 依序試每個位置，回傳第一個不會蓋到別人、也沒超出畫面的（座標是方塊中心）；都不行回傳 null */
export function firstClear(spots: [number, number][], w: number, h: number, taken: Box[], view: { x: number; y: number }): Box | null {
    for (const [x, y] of spots) {
        const box = { x, y, w, h }
        if (x - w / 2 < 0 || x + w / 2 > view.x || y - h / 2 < 0 || y + h / 2 > view.y) continue
        if (!taken.some(t => hit(t, box))) return box
    }
    return null
}

/** 中文字約等於字級寬，數字和符號約六成 */
export const textWidth = (s: string, size: number) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? size : size * 0.6), 0)

/** 中文站名後面附上當地寫法，才對得到現場的站牌；日文漢字本來就看得懂，不用附 */
const stopName = (s: MetroStation) => (s.alt && /[가-힣]/.test(s.alt) ? `${s.name} ${s.alt}` : s.name)

/** 點線或標籤時的說明 */
export const rideTip = (r: MetroRide) =>
    `${escapeHtml(rideLabel(r))}<br>${escapeHtml(stopName(r.from))} → ${escapeHtml(stopName(r.to))}${r.guessed ? '（車站照距離推測）' : ''}`

/** 放大到這裡，才點出途中經過的站；太小的話密密麻麻，線會像虛線 */
const VIA_ZOOM = 13

/** 要搭的捷運旁邊的字：路線和分鐘、上下車站名、途中經過的站。會避開行程圖釘和彼此，擠不下就不寫（點線看得到） */
export class RideLabels extends L.LayerGroup {
    private all: { ride: MetroRide; leg: number }[] = []
    private legs: number[] | null = null
    private get shown() { return this.all.filter(x => !this.legs || this.legs.includes(x.leg)) }
    private get rides() { return this.shown.map(x => x.ride) }
    private map?: L.Map
    constructor(private pins: Pt[], private onTap?: (leg: number) => void) { super() }

    onAdd(map: L.Map): this {
        super.onAdd(map)
        this.map = map
        map.on('moveend', this.layout, this)
        return this
    }
    onRemove(map: L.Map): this {
        map.off('moveend', this.layout, this)
        this.map = undefined
        return super.onRemove(map) as this
    }
    /** 只寫這幾段的字；null 是全部 */
    focus(legs: number[] | null) { this.legs = legs; this.layout() }
    add(rides: MetroRide[], leg: number) {
        this.all.push(...rides.map(ride => ({ ride, leg })))
        this.layout()
    }

    private layout() {
        const map = this.map
        if (!map) return
        this.clearLayers()
        const view = map.getSize()
        const px = (p: Pt) => map.latLngToContainerPoint(p)
        // 手機的圖釘尖端在下面、平板的圓點在正中間，兩種都包進去
        const taken: Box[] = this.pins.map(px).map(p => ({ x: p.x, y: p.y - 8, w: 34, h: 50 }))
        const put = (box: Box | null, html: string, tip?: string, leg?: number) => {
            if (!box) return
            taken.push(box)
            const m = L.marker(map.containerPointToLatLng([box.x, box.y]), { interactive: !!tip, keyboard: false, icon: L.divIcon({ className: 'metro-label', html, iconSize: [0, 0] }) })
            if (tip) m.on('click', () => this.onTap?.(leg!))
            if (tip && canHover()) m.bindTooltip(tip)
            m.addTo(this)
        }
        if (map.getZoom() >= VIA_ZOOM) for (const s of this.rides.flatMap(r => r.via)) {
            L.circleMarker(s.at, { radius: 2, stroke: false, fillColor: '#fff', fillOpacity: 1 }).bindTooltip(escapeHtml(s.name)).addTo(this)
        }
        for (const { ride: r, leg } of this.shown) {
            const path = r.path.map(px)
            // 從中間往兩頭找，先貼在線上，再試上下兩側
            const middle = path.map((_, i) => i).sort((a, b) => Math.abs(a - path.length / 2) - Math.abs(b - path.length / 2)).map(i => path[i])
            const spots = [0, -26, 26, -44, 44].flatMap(dy => middle.map(p => [p.x, p.y + dy] as [number, number]))
            put(firstClear(spots, textWidth(rideLabel(r), 12) + 22, 26, taken, view), `<span class="metro-ride" style="background:${r.line.color}">${escapeHtml(rideLabel(r))}</span>`, rideTip(r), leg)
        }
        const done = new Set<string>()
        for (const s of this.rides.flatMap(r => [r.from, r.to])) {
            if (done.has(s.name)) continue
            done.add(s.name)
            const p = px(s.at), w = textWidth(s.name, 12) + 4
            // 圖釘就在車站上時，要離遠一點才放得下
            const spots = [0, 10].flatMap(far => {
                const side = w / 2 + 12 + far
                return [[p.x, p.y + 17 + far], [p.x, p.y - 17 - far], [p.x + side, p.y], [p.x - side, p.y]] as [number, number][]
            })
            put(firstClear(spots, w, 16, taken, view), `<span class="metro-stop">${escapeHtml(s.name)}</span>`)
        }
    }
}
