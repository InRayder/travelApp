import { buildYearRecap, type TripSide, type YearRecap } from '../utils/yearRecap'
import type { TripFacts } from '../utils/collection'
import type { FoodKind } from './foodKinds'
import type { PlaceKind } from './placeKinds'
import type { PassportEntry } from '../utils/passport'

/** 還沒有結束的旅行時，先看年度回顧長什麼樣子。三趟都是假的，不會存進護照 */
export function exampleYear(year: number): YearRecap {
    const trip = (o: Partial<PassportEntry> & Pick<PassportEntry, 'title' | 'country' | 'countryName' | 'cities' | 'start' | 'end' | 'days' | 'spots' | 'km' | 'path'>): PassportEntry =>
        ({ v: 1, liked: [], disliked: [], wishlist: [], moments: [], spotsPerDay: 4, drive: false, diaryDays: 2, expenses: 9, updatedAt: '', ...o })
    const like = (name: string) => ({ name, cat: 'food' })
    const all = [
        trip({ title: '台南 3 天', country: 'tw', countryName: '台灣', cities: ['台南'], start: `${year}-02-14`, end: `${year}-02-16`, days: 3, spots: 12, km: 380, path: [{ lat: 22.9971, lng: 120.2026 }], liked: [like('阿堂鹹粥')], cover: '/example/diary-yatai.jpg' }),
        trip({ title: '首爾 5 天', country: 'kr', countryName: '韓國', cities: ['首爾'], start: `${year}-06-05`, end: `${year}-06-09`, days: 5, spots: 15, km: 2950, path: [{ lat: 37.5796, lng: 126.977 }], liked: [like('廣藏市場')] }),
        trip({ title: '京阪奈賞楓 6 天', country: 'jp', countryName: '日本', cities: ['京都', '大阪', '奈良'], start: `${year}-11-20`, end: `${year}-11-25`, days: 6, spots: 20, km: 3650, path: [{ lat: 35.005, lng: 135.7649 }, { lat: 34.6687, lng: 135.5013 }, { lat: 34.6851, lng: 135.8398 }], liked: [like('錦市場')], cover: '/example/diary-kinrinko.jpg' }),
    ]
    const side = (o: Partial<TripSide>): TripSide => ({ mates: [], unsure: false, planned: 12, skipped: [], extra: 0, ...o })
    const spot = (n: string, k?: PlaceKind, f?: FoodKind) => ({ n, d: `${year}-01-01`, ...(k ? { k } : {}), ...(f ? { f } : {}) })
    const facts = (places: TripFacts['places'], rail: number, fly: number): TripFacts => ({ v: 1, title: '', start: '', end: '', places, moves: [{ d: '', rail, fly }], hits: {}, updatedAt: '' })
    return buildYearRecap(year, all.map((entry, i) => ({ id: `example-${i}`, entry })), {
        today: `${year}-12-31`, upcoming: 1,
        progress: [{ label: '地點', have: 9, all: 20 }, { label: '美食', have: 7, all: 12 }, { label: '成就', have: 11, all: 36 }],
        sides: {
            'example-0': side({ planned: 13, skipped: ['四草綠色隧道'] }),
            'example-1': side({ mates: ['小美', '阿德', '小安'], planned: 17, skipped: ['N 首爾塔', '北村韓屋村'], extra: 1 }),
            'example-2': side({ mates: ['小美', '媽媽'], planned: 22, skipped: ['貴船神社', '奈良公園餵鹿'], extra: 2 }),
        },
        facts: {
            'example-0': facts([spot('赤崁樓', 'heritage'), spot('神農街', 'oldtown'), spot('祀典武廟', 'temple'), spot('安平老街', 'oldtown')], 2, 0),
            'example-1': facts([spot('景福宮', 'castle'), spot('廣藏市場', 'market'), spot('明洞咖啡', undefined, 'cafe'), spot('烤肉店', undefined, 'yakiniku')], 14, 2930),
            'example-2': facts([spot('八坂神社', 'shrine'), spot('伏見稻荷大社', 'shrine'), spot('春日大社', 'shrine'), spot('平安神宮', 'shrine'), spot('清水寺', 'temple'), spot('東大寺', 'temple'), spot('錦市場', 'market'), spot('黑門市場', 'market'), spot('祇園咖啡', undefined, 'cafe')], 21, 3420),
        },
    })!
}
