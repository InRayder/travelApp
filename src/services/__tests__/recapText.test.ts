import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { recapText, watchRecapText, saveRecapText, clampRecapText } from '../recapText'
import { useTripListStore, LEGACY_TRIP_ID } from '../../stores/tripList'
import { useTripStore } from '../../stores/trip'
import { EXAMPLE_RECAP_TEXT } from '../../data/exampleRecap'

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
})

const text = (title: string) => ({ title, summary: '小結', days: ['一'], awards: [], edited: false })

describe('旅程回顧的 AI 文字（本機行程）', () => {
    it('範例行程第一次打開就有示範文字，不用 AI', () => {
        useTripListStore().loadIndex()
        useTripStore().loadData(LEGACY_TRIP_ID)
        watchRecapText(LEGACY_TRIP_ID, false)
        expect(recapText.loaded).toBe(true)
        expect(recapText.data?.title).toBe(EXAMPLE_RECAP_TEXT.title)
    })

    it('自動寫的不蓋掉已經有的；重寫或修改會蓋掉；換行程分開', async () => {
        const list = useTripListStore()
        list.loadIndex()
        list.createTrip('別趟')
        const id = list.activeTripId
        watchRecapText(id, false)
        expect(recapText.data).toBeNull()
        expect(await saveRecapText(text('第一版'), { onlyIfMissing: true })).toBe(true)
        expect(await saveRecapText(text('第二版'), { onlyIfMissing: true })).toBe(false)
        expect(recapText.data?.title).toBe('第一版')
        await saveRecapText({ ...text('改過'), edited: true })
        expect(recapText.data).toMatchObject({ title: '改過', edited: true, updatedBy: 'me' })

        watchRecapText('other', false)
        expect(recapText.data).toBeNull()
        watchRecapText(id, false)
        expect(recapText.data?.title).toBe('改過')
    })

    it('存之前限制長度、拿掉空的獎項', () => {
        const out = clampRecapText({ title: ' ' + 'x'.repeat(99), summary: 'y'.repeat(999), days: [' a ', ''], awards: [{ name: '我', award: '', reason: '' }, { name: '小美', award: '獎', reason: 'z'.repeat(99) }], edited: true })
        expect(out.title).toHaveLength(30)
        expect(out.summary).toHaveLength(300)
        expect(out.days).toEqual(['a', ''])
        expect(out.awards).toEqual([{ name: '小美', award: '獎', reason: 'z'.repeat(60) }])
    })
})
