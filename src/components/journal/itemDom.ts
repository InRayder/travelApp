/** 把手札裡的一樣東西變成畫面上的元件。版面拖曳要快，所以直接操作 DOM，不經過 Vue */
import { AP_ARTS } from '../../data/journalArt'
import { ICON_ARTS } from '../../data/placeIcons'
import { loadStickerArt, stickerSvg } from '../collect/stickerArt'
import { fontOf, scalePath, sizeOf, type ItemOf, type JournalItem, type MapPoint } from '../../utils/journal'
import { coastKeys, mapShapes, mapView, shapesToSvg, ticketShapes, TICKET_H, TICKET_W, type CoastTile } from '../../utils/journalDraw'

const BACKS = import.meta.glob<string>('../../assets/journal/ap-*.webp', { eager: true, query: '?url', import: 'default' })
export const apBack = (k: string) => BACKS[`../../assets/journal/ap-${k}.webp`] || ''
export const apArt = (k: string) => AP_ARTS.find(a => a.k === k) || AP_ARTS[0]
export const iconArt = (k: string) => ICON_ARTS.find(a => a.k === k) || ICON_ARTS[0]
export const artName = (t: 'ap' | 'icon', k: string) => (t === 'ap' ? apArt(k) : iconArt(k)).name

let uid = 0
/** 同一張圖放很多次時，裡面的 id 要不一樣，不然裁切會互相影響 */
export const ownIds = (svg: string) => { const p = `j${++uid}_`; return svg.replace(/(id="|url\(#)/g, `$1${p}`) }
export const apSvg = (k: string) => { const a = apArt(k); return `<svg viewBox="${a.box.join(' ')}" width="${a.box[2]}" height="${a.box[3]}" xmlns="http://www.w3.org/2000/svg">${ownIds(a.svg)}</svg>` }
export const iconSvg = (k: string, pad = 0) => `<svg viewBox="${-pad} ${-pad} ${48 + pad * 2} ${48 + pad * 2}" width="48" height="48" xmlns="http://www.w3.org/2000/svg">${ownIds(iconArt(k).svg)}</svg>`

// ---- 海岸線 ----
/** null 是整塊都是海，undefined 是沒網路載不到 */
type Loaded = CoastTile | null | undefined
const tiles = new Map<string, Promise<Loaded>>()
const ready = new Map<string, CoastTile | null>()
function tile(key: string) {
    let p = tiles.get(key)
    if (!p) {
        p = fetch(`${import.meta.env.BASE_URL}journal/coast/${key}.json`).then(r => (r.ok ? r.json() : null)).then((t: CoastTile | null): Loaded => (Array.isArray(t?.f) && Array.isArray(t?.l) ? t : null))
        // 整塊都是海的沒有檔案，會拿到別的東西；沒網路的下次再試
        p = p.catch(e => { if (e instanceof SyntaxError) return null; tiles.delete(key); return undefined })
        void p.then(t => { if (t !== undefined) ready.set(key, t) })
        tiles.set(key, p)
    }
    return p
}
const keysOf = (pts: MapPoint[], w: number, h: number) => (pts.length ? coastKeys(mapView(pts, w, h).box) : [])
/** 回傳 null：沒網路，先不畫海 */
export async function loadCoast(pts: MapPoint[], w: number, h: number): Promise<CoastTile[] | null> {
    const got = await Promise.all(keysOf(pts, w, h).map(tile))
    return got.includes(undefined) ? null : got.filter((t): t is CoastTile => !!t)
}
function mapSvg(i: ItemOf<'map'>, w: number, h: number, got: CoastTile[] | null) {
    return shapesToSvg(mapShapes(i.pts, i.look, w, h, got), w, h, `${i.name}地圖`)
}
/** 先畫路線，海岸線載好再補上 */
function drawMap(box: HTMLElement, i: ItemOf<'map'>, w: number, h: number) {
    const keys = keysOf(i.pts, w, h), have = keys.every(k => ready.has(k))
    box.innerHTML = mapSvg(i, w, h, have ? keys.flatMap(k => ready.get(k) || []) : null)
    if (!have) void loadCoast(i.pts, w, h).then(t => { box.innerHTML = mapSvg(i, w, h, t) })
}
export const mapThumb = (pts: MapPoint[]) => shapesToSvg(mapShapes(pts, 'paper', 400, 300, null), 400, 300, '')

// ---- 印章換印泥色 ----
const tints = new Map<string, Promise<string>>()
export function tintStamp(src: string, ink: string, id: string): Promise<string> {
    const key = id + ink
    let p = tints.get(key)
    if (!p) {
        p = (async () => {
            const im = new Image()
            im.src = src
            await im.decode()
            const c = document.createElement('canvas'), g = c.getContext('2d')
            c.width = c.height = 460
            if (!g) return src
            g.drawImage(im, 0, 0, 460, 460)
            g.globalCompositeOperation = 'source-in'
            g.fillStyle = ink
            g.fillRect(0, 0, 460, 460)
            return c.toDataURL()
        })()
        p.catch(() => tints.delete(key))
        tints.set(key, p)
    }
    return p
}

const div = (cls: string, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d }

function content(i: JournalItem, fileUrl: (id: string) => string): HTMLElement {
    const [w, h] = sizeOf(i)
    switch (i.t) {
        case 'photo': {
            const d = div(`jn-photo jn-${i.frame}`), im = document.createElement('img'), p = document.createElement('p')
            im.src = fileUrl(i.file); im.alt = i.cap || '照片'; im.draggable = false
            im.style.width = `${w}px`; im.style.height = `${h}px`
            p.textContent = i.cap; p.style.width = `${w}px`
            d.append(im, p)
            return d
        }
        case 'text': {
            const d = div(`jn-text${i.bg ? ` jn-${i.bg}` : ''}`), f = fontOf(i.font)
            d.textContent = i.text || '打字'
            Object.assign(d.style, { fontFamily: f.css, fontWeight: String(f.weight), fontSize: `${i.size}px`, color: i.color }, i.w ? { width: `${i.w}px`, maxWidth: 'none' } : {})
            return d
        }
        case 'stamp': {
            const im = document.createElement('img'), src = fileUrl(i.file)
            im.alt = i.name ? `${i.name}印章` : '印章'; im.draggable = false
            if (src) void tintStamp(src, i.ink, i.file).then(u => { im.src = u }).catch(() => { im.src = src })
            return im
        }
        case 'map': {
            const d = div(`jn-map${i.look === 'sketch' ? ' jn-sketch' : ''}`), b = div('')
            d.append(b)
            drawMap(b, i, w, h)
            return d
        }
        case 'ap': {
            const a = apArt(i.art), d = div('jn-ap', `<img src="${apBack(a.k)}" alt="" draggable="false">${apSvg(a.k)}`)
            d.style.width = `${a.box[2]}px`; d.style.height = `${a.box[3]}px`
            d.setAttribute('role', 'img'); d.setAttribute('aria-label', a.name)
            return d
        }
        case 'icon': {
            const d = div('jn-icon', iconSvg(i.art))
            d.style.width = `${w}px`; d.style.height = `${h}px`
            d.setAttribute('role', 'img'); d.setAttribute('aria-label', `${iconArt(i.art).name}貼紙`)
            return d
        }
        case 'badge': {
            const d = div('jn-badge', stickerSvg({ id: i.art, name: i.name, date: i.date, lv: i.lv }))
            d.style.width = `${w}px`; d.style.height = `${h}px`
            d.setAttribute('role', 'img'); d.setAttribute('aria-label', `${i.name}貼紙`)
            if (!d.firstChild) void loadStickerArt().then(draw => { d.innerHTML = draw({ id: i.art, name: i.name, date: i.date, lv: i.lv }) }).catch(e => console.warn('[journal] 貼紙載不到', e))
            return d
        }
        case 'tape': {
            const d = div(`jn-tape jn-tape${i.art}`)
            d.style.width = `${w}px`; d.style.height = `${h}px`
            return d
        }
        case 'ticket': return div('jn-ticket', shapesToSvg(ticketShapes(i.ticket), TICKET_W, TICKET_H, `${i.ticket.title}車票`))
        case 'ink': {
            const d = i.w || i.h ? scalePath(i.d, w / i.bw, h / i.bh) : i.d
            const b = div('', `<svg width="${w}" height="${h}" viewBox="${-w / 2} ${-h / 2} ${w} ${h}"><path/></svg>`), p = b.querySelector('path')!
            p.setAttribute('d', d); p.setAttribute('stroke', i.color); p.setAttribute('stroke-width', String(i.size))
            return b
        }
    }
}

export const moveTo = (e: HTMLElement, i: JournalItem) => { e.style.transform = `translate(${i.x}px,${i.y}px) rotate(${i.r}deg) scale(${i.s}) translate(-50%,-50%)` }

export function itemElement(i: JournalItem, fileUrl: (id: string) => string): HTMLElement {
    const e = div(`jn-it jn-k-${i.t}${i.t === 'ink' && i.hl ? ' jn-hl' : ''}${i.lk ? ' jn-locked' : ''}`)
    e.dataset.id = i.id
    e.append(content(i, fileUrl))
    moveTo(e, i)
    return e
}
