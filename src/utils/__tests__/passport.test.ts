import { describe, it, expect } from 'vitest'
import { buildPassportEntry, passportTotals, passportBadges, onThisDay, nearestCity, downsample, passportFingerprint, type PassportEntry } from '../passport'
import { buildRecap } from '../recap'
import { EXAMPLE_TRIP } from '../../data/exampleTrip'
import { buildExampleDiary } from '../../data/exampleDiary'
import { createDefaultCurrencies } from '../../stores/tripCore/defaults'
import type { Day, Expense } from '../../stores/types'

const trip = EXAMPLE_TRIP as unknown as { title: string; startDate: string; days: Day[]; expenses: Expense[]; attractionGuides: any }
const days = trip.days.map((d, i) => ({ ...d, events: d.events.map((e, j) => ({ ...e, id: `e${i}_${j}` })) }))
const diaries = Object.values(buildExampleDiary(days))
const currencies = createDefaultCurrencies()
const recap = buildRecap({
    title: trip.title, startDate: trip.startDate, days, expenses: trip.expenses, currencies,
    base: 'JPY', categories: [], people: 3, diaries, guides: trip.attractionGuides,
})
const entry = buildPassportEntry({ recap, diaries, myUid: 'me', guides: trip.attractionGuides, currencies, base: 'JPY', expenseCount: trip.expenses.length, now: new Date('2027-02-01T00:00:00Z') })

const mk = (over: Partial<PassportEntry>): PassportEntry => ({ ...entry, ...over })

describe('旅行護照', () => {
    it('範例九州行：日本、城市依走過的順序、路線、只有我的讚雷', () => {
        expect(entry.country).toBe('jp')
        expect(entry.countryName).toBe('日本')
        expect(entry.cities[0]).toBe('福岡')
        expect(entry.cities).toEqual(expect.arrayContaining(['由布院', '北九州']))
        expect(entry.days).toBe(5)
        expect(entry.path.length).toBeGreaterThan(5)
        expect(entry.path.length).toBeLessThanOrEqual(300)
        const myLikes = diaries.filter(d => d.uid === 'me').flatMap(d => Object.values(d.ratings || {})).filter(r => r === 'up').length
        expect(entry.liked.length).toBeLessThanOrEqual(myLikes)
        expect(entry.spendTwd).toBeGreaterThan(0)
        expect(entry.moments.length).toBe(5)
        expect(entry.moments[0].date).toBe(recap.startDate)
    })

    it('座標離城市太遠就不算城市；最近的優先', () => {
        expect(nearestCity({ lat: 33.59, lng: 130.40 })?.name).toBe('福岡')
        expect(nearestCity({ lat: 33.52, lng: 130.535 })?.name).toBe('太宰府')
        expect(nearestCity({ lat: 0, lng: -160 })).toBeNull()
    })

    it('取樣保留頭尾、不超過上限', () => {
        const l = Array.from({ length: 1000 }, (_, i) => i)
        const d = downsample(l, 300)
        expect(d.length).toBe(300)
        expect(d[0]).toBe(0)
        expect(d[299]).toBe(999)
    })

    it('內容沒變時指紋一樣（不看更新時間）', () => {
        expect(passportFingerprint(entry)).toBe(passportFingerprint({ ...entry, updatedAt: 'x' }))
        expect(passportFingerprint(entry)).not.toBe(passportFingerprint({ ...entry, km: 1 }))
    })

    it('總數與徽章：國家、城市各一枚，里程碑看累計', () => {
        const kr = mk({ country: 'kr', countryName: '韓國', cities: ['首爾'], days: 6, drive: true, expenses: 10, diaryDays: 2 })
        const list = [entry, kr]
        const t = passportTotals(list)
        expect(t.countries).toBe(2)
        expect(t.days).toBe(11)
        const b = passportBadges(list)
        expect(b.filter(x => x.kind === 'country').map(x => x.label)).toEqual(['日本', '韓國'])
        expect(b.some(x => x.kind === 'city' && x.label === '首爾')).toBe(true)
        const m = Object.fromEntries(b.filter(x => x.kind === 'milestone').map(x => [x.id, x.earned]))
        expect(m['m:days10']).toBe(true)
        expect(m['m:days30']).toBe(false)
        expect(m['m:drive']).toBe(true)
        expect(m['m:countries5']).toBe(false)
        expect(b.filter(x => x.kind === 'milestone')).toHaveLength(6)
    })

    it('去年今日：月日相同、年份更早，挑最近一年', () => {
        const a = mk({ title: 'A', moments: [{ date: '2025-03-10', text: '舊' }] })
        const b = mk({ title: 'B', moments: [{ date: '2026-03-10', text: '新' }] })
        const r = onThisDay({ a, b }, '2027-03-10')
        expect(r?.title).toBe('B')
        expect(r?.yearsAgo).toBe(1)
        expect(onThisDay({ a, b }, '2027-03-11')).toBeNull()
        expect(onThisDay({ c: mk({ moments: [{ date: '2027-03-10', text: '今年' }] }) }, '2027-03-10')).toBeNull()
    })
})
