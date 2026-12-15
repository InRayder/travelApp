import { describe, expect, it } from 'vitest'
import type { PassportEntry } from '../passport'
import { carryOverWishes, dislikedChecks, matchDisliked, normName, preferenceSummary, sameName, wishToGuide, SUMMARY_MAX } from '../experience'
import type { Day } from '../../stores/types'

const entry = (over: Partial<PassportEntry>): PassportEntry => ({
    v: 1, title: '九州冬季 5 天', country: 'jp', countryName: '日本', cities: ['福岡'], start: '2025-12-13', end: '2025-12-17',
    days: 5, spots: 20, km: 300, path: [], liked: [], disliked: [], wishlist: [], spotsPerDay: 4, moments: [],
    drive: false, diaryDays: 0, expenses: 0, updatedAt: '2025-12-20T00:00:00.000Z', ...over,
})
const wish = (name: string, must = false, extra: Record<string, unknown> = {}) => ({ name, desc: `${name}介紹`, tags: ['美食'], must, ...extra })

describe('地名比對', () => {
    it('去掉括號原文與標點', () => {
        expect(normName('太宰府天滿宮（だざいふ）')).toBe('太宰府天滿宮')
        expect(sameName('一蘭拉麵 博多店', '一蘭拉麵・博多店')).toBe(true)
        expect(sameName('一蘭拉麵', '一蘭拉麵 博多店')).toBe(true)
        // 太短不比包含
        expect(sameName('一蘭', '一蘭拉麵 博多店')).toBe(false)
        expect(sameName('', '一蘭')).toBe(false)
    })
})

describe('沒去成的想去', () => {
    const entries = {
        a: entry({ title: '九州', start: '2024-03-01', wishlist: [wish('太宰府天滿宮', true), wish('柳川遊船'), wish('雅虎巨蛋')] }),
        b: entry({ title: '再訪九州', start: '2025-12-13', wishlist: [wish('太宰府天滿宮（だざいふ）'), wish('門司港')], liked: [{ name: '柳川遊船', cat: 'fun' }] }),
        c: entry({ title: '首爾', country: 'kr', countryName: '韓國', wishlist: [wish('廣藏市場')] }),
    }

    it('同國家、去重、後來去過的不列、一定要排前面', () => {
        const list = carryOverWishes(entries, { country: 'jp' })
        expect(list.map(w => w.name)).toEqual(['太宰府天滿宮（だざいふ）', '門司港', '雅虎巨蛋'])
        // 舊的那趟標一定要，合併後也算一定要
        expect(list[0].must).toBe(true)
        expect(list[0].fromTitle).toBe('再訪九州')
        expect(list.find(w => w.name === '柳川遊船')).toBeUndefined()
    })

    it('新行程已經有的跳過；自訂目的地比國名；不給國家列全部', () => {
        expect(carryOverWishes(entries, { country: 'jp', existing: ['門司港'] }).map(w => w.name)).not.toContain('門司港')
        expect(carryOverWishes(entries, { country: 'custom', countryName: '韓國' }).map(w => w.name)).toEqual(['廣藏市場'])
        expect(carryOverWishes(entries).length).toBe(4)
        expect(carryOverWishes(entries, { country: 'jp', excludeTripId: 'b' }).map(w => w.name)).toEqual(['太宰府天滿宮', '柳川遊船', '雅虎巨蛋'])
    })

    it('變成想去攻略，筆記寫從哪一趟來', () => {
        const [w] = carryOverWishes({ a: entry({ wishlist: [wish('門司港', true, { lat: 33.9, lng: 130.9, thumb: 'https://x/y.jpg' })] }) })
        const g = wishToGuide(w, 0)
        expect(g.status).toBe('want_to_go')
        expect(g.location).toEqual({ name: '門司港', coordinates: [33.9, 130.9] })
        expect(g.thumbnail_url).toBe('https://x/y.jpg')
        expect(g.user_notes).toBe('上次「九州冬季 5 天」沒去成（當時標一定要）')
    })
})

describe('偏好摘要', () => {
    it('沒有過去的旅行就是空的', () => {
        expect(preferenceSummary({})).toBe('')
        expect(preferenceSummary({ a: entry({}) }, { excludeTripId: 'a' })).toBe('')
    })

    it('整理讚、雷、步調、花費、自駕', () => {
        const text = preferenceSummary({
            a: entry({ liked: [{ name: '一蘭拉麵', cat: 'food' }, { name: '由布院溫泉', cat: 'fun' }], disliked: [{ name: '○○食堂', cat: 'food' }], spotsPerDay: 4, perDayTwd: 3150, drive: true }),
            b: entry({ start: '2026-01-01', country: 'kr', countryName: '韓國', liked: [{ name: '一蘭拉麵', cat: 'food' }], spotsPerDay: 5, perDayTwd: 3250 }),
        })
        expect(text).toContain('過去 2 趟（韓國 1、日本 1）')
        expect(text).toContain('按讚過：一蘭拉麵、由布院溫泉（類型：美食 2、景點 1）')
        expect(text).toContain('踩雷過，不要再排：○○食堂')
        expect(text).toContain('每天約 4.5 站')
        expect(text).toContain('每人每天約 NT$3200')
        expect(text).toContain('自駕過 1 趟')
    })

    it('不超過 600 字', () => {
        const liked = Array.from({ length: 100 }, (_, i) => ({ name: `很長很長很長很長很長很長很長的店名第${i}號`, cat: 'food' }))
        const entries = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`t${i}`, entry({ countryName: `國家名稱很長的第${i}國`, country: 'custom', liked, disliked: liked })]))
        expect(Array.from(preferenceSummary(entries)).length).toBeLessThanOrEqual(SUMMARY_MAX)
    })
})

describe('踩雷提醒', () => {
    const places = [
        { name: '○○食堂', cat: 'food', lat: 33.59, lng: 130.42, tripTitle: '九州' },
        { name: '某某拉麵店', cat: 'food', tripTitle: '九州' },
    ]
    it('同名或同類型 150 公尺內', () => {
        expect(matchDisliked({ title: '某某拉麵店', category: 'food' }, places)?.place.name).toBe('某某拉麵店')
        const near = matchDisliked({ title: '隔壁的店', category: 'food', lat: 33.5905, lng: 130.42 }, places)
        expect(near?.place.name).toBe('○○食堂')
        expect(near?.meters).toBeLessThan(150)
        // 不同類型、太遠都不算
        expect(matchDisliked({ title: '隔壁的飯店', category: 'stay', lat: 33.5905, lng: 130.42 }, places)).toBeNull()
        expect(matchDisliked({ title: '遠的店', category: 'food', lat: 33.6, lng: 130.42 }, places)).toBeNull()
    })

    it('體檢列出，可以移到備案', () => {
        const days = [{ date: '', events: [
            { id: 'e1', time: '12:00', title: '某某拉麵店', location: '', category: 'food', cost: 0 },
            { id: 'e2', time: '14:00', title: '博多站', location: '', category: 'transport', cost: 0 },
        ] }] as unknown as Day[]
        const issues = dislikedChecks(days, places)
        expect(issues).toHaveLength(1)
        expect(issues[0]).toMatchObject({ kind: 'disliked', level: 'warn', eventId: 'e1', fix: { kind: 'backup' } })
        expect(issues[0].detail).toContain('（九州）')
        expect(dislikedChecks(days, [])).toEqual([])
    })
})
