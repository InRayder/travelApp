import { buildYearRecap, type YearRecap } from '../utils/yearRecap'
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
    return buildYearRecap(year, all.map((entry, i) => ({ id: `example-${i}`, entry })), { today: `${year}-12-31` })!
}
