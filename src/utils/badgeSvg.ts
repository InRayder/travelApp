/**
 * 收集到的貼紙怎麼畫：收集限定版（地點和美食類型）、城市、成就，外框照等級換顏色。
 * 圖比較大，用到才載入（components/collect/stickerArt.ts）。全部平塗，不用漸層和反光。
 */
import { ACH_ART, CITY_ART } from '../data/badgeArt'
import { FOOD_ARTS } from '../data/foodIcons'
import { ICON_ARTS } from '../data/placeIcons'
import { REGIONS } from '../data/regions'
import { stickerBox, type StickerInfo } from './badge'
import type { FoodKind } from '../data/foodKinds'
import { escapeHtml } from './escapeHtml'
import { regionPath } from './regionShape'

const TINT: Record<string, string> = {
    shrine: '#F7DDD2', temple: '#F1E2C8', church: '#E3DFF2', castle: '#DFE8D2', heritage: '#F3E6BF', oldtown: '#F4DCCB', museum: '#DCDDF0', art: '#F4DCE8', aquarium: '#D3E6F0', zoo: '#F8E2C4',
    park: '#F9DCE1', market: '#F9DFCB', view: '#D5E3F2', garden: '#DBEAD3', nature: '#D5E9DC', onsen: '#F6D9CC', beach: '#FBEBC2', port: '#CFE7E6', light: '#F6DAD4', station: '#D5E6DD',
    ramen: '#F9DFCB', noodle: '#DCE8F2', sushi: '#F6E3CF', seafood: '#D3EAF0', yakiniku: '#F4DCD2', hotpot: '#E9E3F2', fried: '#FBEBC2', rice: '#F3E3BE', izakaya: '#F9E0B4', street: '#F8D9CC', cafe: '#EADFD3', sweet: '#FBDCE3',
}
/** 外框：[底色, 刻度和小星星] */
const FRAMES = [['#B98B5E', '#8A6138'], ['#97A3AD', '#DDE4E9'], ['#D9A21B', '#8E6710'], ['#25365E', '#F2CF63']]
const frameOf = (lv?: number) => FRAMES[Math.min(4, Math.max(1, lv || 1)) - 1]
const INK = '#2E2C29', CREAM = '#FFF8E6'
/** 還沒畫圖的城市輪流用這幾個底色 */
const CITY_COLORS = ['#2F6B4F', '#94432F', '#2F4A6A', '#7A5A2B', '#5B4A7E', '#1F6F78', '#A0522D', '#8A3A55']

const f2 = (n: number) => Number(n.toFixed(2))
function scallop(cx: number, cy: number, r: number, n: number, d: number) {
    let p = ''
    for (let i = 0; i <= n; i++) {
        const a = (i / n) * 2 * Math.PI - Math.PI / 2, x = f2(cx + r * Math.cos(a)), y = f2(cy + r * Math.sin(a))
        p += i ? `A${d} ${d} 0 0 1 ${x} ${y}` : `M${x} ${y}`
    }
    return `${p}Z`
}
const RING_BACK = scallop(60, 56, 50, 22, 7.4), RING = scallop(60, 56, 48, 22, 7.1)
const TICKS = Array.from({ length: 66 }, (_, i) => { const a = (i / 66) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); return `M${f2(60 + 46.5 * c)} ${f2(56 + 46.5 * s)}L${f2(60 + 51 * c)} ${f2(56 + 51 * s)}` }).join('')

/** 星空框：一圈大大小小的星 */
const star = (x: number, y: number, r: number) => `M${f2(x)} ${f2(y - r)}Q${f2(x)} ${f2(y)} ${f2(x + r)} ${f2(y)}Q${f2(x)} ${f2(y)} ${f2(x)} ${f2(y + r)}Q${f2(x)} ${f2(y)} ${f2(x - r)} ${f2(y)}Q${f2(x)} ${f2(y)} ${f2(x)} ${f2(y - r)}Z`
const RING_STARS = Array.from({ length: 22 }, (_, i) => { const a = ((i + .5) / 22) * 2 * Math.PI - Math.PI / 2; return star(60 + 49.6 * Math.cos(a), 56 + 49.6 * Math.sin(a), i % 2 ? 2 : 4) }).join('')

/** 字大概幾個全形字寬 */
const ems = (s: string) => [...s].reduce((n, c) => n + (c.charCodeAt(0) < 256 ? .56 : 1), 0)
/** 放不下就縮小，再放不下就截斷 */
function fit(s: string, width: number, max: number, min: number): { text: string; size: number } {
    let text = s
    while (ems(text) * min > width && text.length > 1) text = [...text].slice(0, -1).join('')
    if (text !== s) text = [...text].slice(0, -1).join('') + '…'
    return { text: escapeHtml(text), size: f2(Math.min(max, width / Math.max(1, ems(text)))) }
}
const dots = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${Number(iso.slice(0, 4))}.${Number(iso.slice(5, 7))}.${Number(iso.slice(8, 10))}` : '')
const words = (y: number, size: number, weight: number, color: string, t: string, space = 0) => `<text x="60" y="${y}" text-anchor="middle" font-family="'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}"${space ? ` letter-spacing="${space}"` : ''}>${t}</text>`

function kindArt(kind: string, name: string, date: string, lv?: number) {
    const [edge, mark] = frameOf(lv), t = fit(name, 100, 9.2, 6.4), w = f2(Math.max(72, ems(name) * t.size + 20, 0)), bw = Math.min(118, w), x = f2(60 - bw / 2), day = dots(date)
    return `<path d="${RING_BACK}" fill="#fff" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><rect x="${f2(x - 4)}" y="86" width="${f2(bw + 8)}" height="36" rx="8" fill="#fff"/>`
        + `<path d="${RING}" fill="${edge}"/>${(lv || 1) > 3 ? `<path d="${RING_STARS}" fill="${mark}"/>` : `<path d="${TICKS}" stroke="${mark}" stroke-width=".9" stroke-linecap="round"/>`}<circle cx="60" cy="56" r="44" fill="#FFF7E0"/><circle cx="60" cy="56" r="41.8" fill="${TINT[kind] || '#F3E6BF'}"/>`
        + `<circle cx="60" cy="56" r="39.4" fill="none" stroke="#fff" stroke-dasharray="1 3.4" stroke-linecap="round"/><svg x="31" y="25" width="58" height="58" viewBox="0 0 48 48">${FOOD_ARTS[kind as FoodKind] || ICON_ARTS.find(a => a.k === kind)?.svg || ''}</svg>`
        + `<rect x="${x}" y="89" width="${bw}" height="29" rx="4" fill="${INK}"/><rect x="${f2(x + 2.2)}" y="91.2" width="${f2(bw - 4.4)}" height="24.6" rx="2.5" fill="none" stroke="${(lv || 1) > 3 ? mark : edge}" stroke-width=".9"/>`
        + (day ? words(102.5, t.size, 800, '#fff', t.text) + words(112, 7, 700, '#F0D586', day, .4) : words(107, t.size, 800, '#fff', t.text))
}

/** 沒有專屬圖案的城市：一張攤開的地圖和圖釘 */
const PLAIN_CITY = `<path d="M5 14l12-4 14 4 12-4v26l-12 4-14-4-12 4z" fill="${CREAM}"/><path d="M17 10v26M31 14v26" stroke="@C" stroke-width="1.4"/><path d="M8 31q8-7 14-3t10-4 8-3" fill="none" stroke="@C" stroke-width="1.8" stroke-dasharray="2.6 2.4" stroke-linecap="round"/><path d="M25 26c-5-7-8-10-8-14a8 8 0 0 1 16 0c0 4-3 7-8 14z" fill="${CREAM}" stroke="@C" stroke-width="2"/><circle cx="25" cy="12" r="3" fill="@C"/>`
/** 城市和成就：第 2 級開始，白邊外面多一圈顏色；星空框再加一圈星點 */
const edged = (shape: (attrs: string) => string, lv?: number) => {
    const [edge, mark] = frameOf(lv)
    return (lv || 1) < 2 ? '' : shape(`fill="${edge}" stroke="${edge}" stroke-width="10" stroke-linejoin="round"`) + ((lv || 1) > 3 ? shape(`fill="none" stroke="${mark}" stroke-width="5.6" stroke-linecap="round" stroke-dasharray="0 9.5"`) : '')
}
/** 縣市：那個縣市的地圖形狀 */
function regionArt(country: string, name: string): string {
    const r = REGIONS[country]?.find(x => x.n === name)
    if (!r) return PLAIN_CITY
    const d = regionPath(r)
    return `<path d="${d}" transform="translate(1.6 1.8)" fill="#000" fill-opacity=".28"/><path d="${d}" stroke="${CREAM}" stroke-width=".8" stroke-linejoin="round"/>`
}
function cityArt(name: string, date: string, lv?: number, region?: string) {
    const own = region ? undefined : CITY_ART[name], c = own?.[0] || CITY_COLORS[[...name].reduce((n, ch) => (n * 7 + ch.charCodeAt(0)) % 9973, 0) % CITY_COLORS.length], t = fit(name, 80, 15, 8), day = dots(date)
    return edged(a => `<rect x="6" y="6" width="108" height="108" rx="16" ${a}/>`, lv) + `<rect x="6" y="6" width="108" height="108" rx="16" fill="#fff"/><rect x="11" y="11" width="98" height="98" rx="12" fill="${c}"/><rect x="15" y="15" width="90" height="90" rx="9" fill="none" stroke="${CREAM}" stroke-width="1.2" stroke-dasharray="4 3"/>`
        + `<svg x="32" y="19" width="56" height="56" viewBox="0 0 48 48" fill="${CREAM}">${(region ? regionArt(region, name) : own?.[1] || PLAIN_CITY).replace(/@C/g, c)}</svg>${words(day ? 90 : 93, t.size, 900, CREAM, t.text, 1.5)}${day ? words(100.5, 7, 700, CREAM, day, 1) : ''}`
}
function achArt(id: string, lv?: number) {
    const a = ACH_ART[id] || ACH_ART.first
    return edged(attrs => `<path d="${a[0]}" ${attrs}/>`, lv) + `<path d="${a[0]}" fill="#fff"/><g font-family="'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif">${a[1]}</g>`
}

let uid = 0
/** 一張貼紙的 SVG。同一頁放很多張時，裡面的 id 要不一樣，不然裁切會互相影響 */
export function badgeSvg({ id, name, date, lv }: StickerInfo): string {
    const [type, key, place] = id.split(':'), box = stickerBox(id), p = `b${++uid}_`
    const art = type === 'ach' ? achArt(key, lv) : type === 'city' ? cityArt(name, date, lv) : type === 'region' ? cityArt(place || name, date, lv, key) : kindArt(key, name, date, lv)
    return `<svg viewBox="${box.join(' ')}" width="${box[2]}" height="${box[3]}" xmlns="http://www.w3.org/2000/svg">${art.replace(/(id="|url\(#)/g, `$1${p}`)}</svg>`
}
