/** 今天頁大格要用哪張插圖：看要去的那一站是哪種地方。海邊衝浪是 sea，其他的圖在 components/today/placeScenes.ts */
import type { Event } from '../stores/types'
import type { PLACE_SCENES } from '../components/today/placeScenes'
import type { PlaceKind } from '../data/placeKinds'
import { kindOf } from './placeKind'
import { parseTime } from './time'

export type HeroScene = 'sea' | keyof typeof PLACE_SCENES

const BY_KIND: Record<PlaceKind, HeroScene> = {
    shrine: 'shrine', temple: 'oldtown', oldtown: 'oldtown', heritage: 'oldtown', church: 'church', castle: 'castle',
    museum: 'museum', art: 'museum', aquarium: 'aquarium', zoo: 'zoo', park: 'park', market: 'food', view: 'view',
    garden: 'garden', nature: 'mountain', onsen: 'onsen', beach: 'sea', port: 'sea', light: 'sea', station: 'train',
}
const AIRPORT = /機場|机场|空港|airport|공항/i
const BOAT = /船|渡輪|フェリー|ferry|cruise/i
/** 圖鑑不收的地點，看名字挑一張接近的 */
const BY_NAME: [HeroScene, RegExp][] = [
    ['sea', /海|灣|湾|[島岬浦]|沙灘|衝浪|浮潛|潛水|beach|\bbay\b|island/i],
    ['sea', BOAT],
    ['garden', /[湖池潭川溪]|水鄉|花|櫻|桜|梅|紅葉|楓|公園|公园|\bpark\b|\blake\b/i],
    ['mountain', /[山峰岳峠嶺]|高原|牧場|森林|步道|登山|健行|滑雪|瀑布|[瀧滝]|纜車|ロープウェイ|mountain|hiking|trail|falls/i],
    ['oldtown', /老街|街道|小路|橫丁|横丁|古蹟|古民家|老城/],
    ['shop', /商店街|百貨|商場|購物|outlet|mall/i],
]
/** 都看不出來：同一站固定用同一張，不同站不會一直是同一張 */
const OTHERS: HeroScene[] = ['view', 'mountain', 'sea', 'garden']

export function sceneOf(e: Pick<Event, 'title' | 'category' | 'time'> & Partial<Pick<Event, 'location' | 'kind'>>): HeroScene {
    const title = e.title || ''
    if (e.category === 'flight') return 'flight'
    if (e.category === 'transport') return BOAT.test(title) ? 'sea' : AIRPORT.test(title) ? 'flight' : 'train'
    const kind = kindOf(e)
    if (e.category === 'food') return 'food'
    if (e.category === 'shop') return kind === 'oldtown' ? 'oldtown' : 'shop'
    // 白天先去飯店放行李，還沒要睡
    if (e.category === 'stay') return kind === 'onsen' ? 'onsen' : parseTime(e.time) >= 17 * 60 ? 'night' : 'view'
    if (kind) return BY_KIND[kind]
    return BY_NAME.find(([, re]) => re.test(title))?.[0]
        ?? (AIRPORT.test(title) ? 'flight' : OTHERS[[...title].reduce((n, c) => n + c.codePointAt(0)!, 0) % OTHERS.length])
}

/** stop 是下一站，沒有就是現在這站；都沒有代表今天走完了（last 是今天最後一站）或沒排行程 */
export function heroScene(stop: Event | null | undefined, last: Event | undefined, nowMin: number): HeroScene {
    if (stop) return sceneOf(stop)
    if (!last) return 'sea'
    return nowMin >= 17 * 60 || nowMin < 5 * 60 ? 'night' : sceneOf(last)
}
