import { describe, it, expect } from 'vitest'
import { countryAt, groupStamps, tripOfStamp, tripOnDate, tripSpan, type TripSpan } from '../stampGroups'
import type { Stamp } from '../../services/stampBox'

const trip = (id: string, title: string, start: string, end: string, o: Partial<TripSpan> = {}): TripSpan => ({ id, title, start, end, country: 'jp', countryName: '日本', ...o })
const stamp = (id: string, date: string, o: Partial<Stamp> = {}): Stamp => ({ id, name: id, date, frame: 'round', ink: '#000', art: '', image: '', createdAt: '', ...o })
const kyushu = trip('k', '九州', '2027-01-04', '2027-01-08')
const seoul = trip('s', '首爾', '2026-10-01', '2026-10-04', { country: 'kr', countryName: '韓國' })
const at = (lat: number, lng: number) => ({ lat, lng, name: '', source: 'map' as const })

describe('印章分組', () => {
    it('位置在哪一國：城市範圍外看最近的城市，太遠就不猜', () => {
        expect(countryAt({ lat: 35.6586, lng: 139.7454 })).toBe('jp')
        expect(countryAt({ lat: 35.3606, lng: 138.7274 })).toBe('jp')
        expect(countryAt({ lat: 37.55, lng: 126.99 })).toBe('kr')
        expect(countryAt({ lat: 0, lng: -30 })).toBe('')
    })

    it('從行程算出日期範圍和國家', () => {
        const days = [{ events: [{ category: 'fun', lat: 37.57, lng: 126.98 }] }, { events: [] }, {}] as any
        expect(tripSpan('a', { title: 'x', startDate: '2026-12-30', days })).toMatchObject({ start: '2026-12-30', end: '2027-01-01', country: 'kr', countryName: '韓國' })
        expect(tripSpan('a', { title: 'x', startDate: '2026-12-30', days: [{ events: [] }] as any, settings: { destination: { id: 'custom', country: '埃及' } as any } })).toMatchObject({ countryName: '埃及' })
        expect(tripSpan('a', { startDate: '', days })).toBeNull()
        expect(tripSpan('a', {})).toBeNull()
    })

    it('用日期對行程：頭尾都算，目前打開的優先，範例排最後', () => {
        const example = trip('e', '範例', '2027-01-01', '2027-01-31', { example: true })
        const other = trip('o', '另一趟', '2027-01-06', '2027-01-09')
        expect(tripOnDate('2027-01-04', [kyushu])?.id).toBe('k')
        expect(tripOnDate('2027-01-08', [kyushu])?.id).toBe('k')
        expect(tripOnDate('2027-01-09', [kyushu])).toBeNull()
        expect(tripOnDate('', [kyushu])).toBeNull()
        expect(tripOnDate('2027-01-07', [other, kyushu], 'k')?.id).toBe('k')
        expect(tripOnDate('2027-01-05', [example, kyushu], 'e')?.id).toBe('k')
    })

    it('自己選的優先；行程刪了還記得，換了 id 用同名對回來', () => {
        expect(tripOfStamp(stamp('a', '2027-01-05', { trip: { id: 's', title: '首爾' } }), [kyushu, seoul])?.id).toBe('s')
        expect(tripOfStamp(stamp('a', '2027-01-05', { trip: null }), [kyushu])).toBeNull()
        expect(tripOfStamp(stamp('a', '2027-01-05', { trip: { id: 'gone', title: '舊行程' } }), [kyushu])).toEqual({ id: 'gone', title: '舊行程' })
        expect(tripOfStamp(stamp('a', '2027-01-05', { trip: { id: 'old', title: '九州' } }), [kyushu])?.id).toBe('k')
    })

    it('分成行程和國家：地點優先，沒地點看行程，都沒有放最後', () => {
        const list = [
            stamp('無', '2020-01-01'),
            stamp('景福宮', '2026-10-02'),
            stamp('小倉城', '2027-01-05'),
            stamp('東京鐵塔', '2020-05-05', { place: at(35.6586, 139.7454) }),
        ]
        const show = (m: 'trip' | 'country') => groupStamps(list, m, [kyushu, seoul]).map(g => [g.label, g.stamps.map(s => s.id).join()])
        expect(show('trip')).toEqual([['九州', '小倉城'], ['首爾', '景福宮'], ['沒有行程', '無,東京鐵塔']])
        expect(show('country')).toEqual([['日本', '小倉城,東京鐵塔'], ['韓國', '景福宮'], ['還不知道國家', '無']])
        expect(groupStamps(list, 'all', []).map(g => g.stamps.length)).toEqual([4])
    })
})
