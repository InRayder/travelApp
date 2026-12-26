import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { guessDestination } from '../guessDestination'
import { useTripStore } from '../../stores/trip'
import AccountingDashboard from '../../components/tablet/AccountingDashboard.vue'

const stop = (lat: number, lng: number, category = 'sightseeing') => ({ lat, lng, category })
const id = (t: Parameters<typeof guessDestination>[0]) => guessDestination(t)?.id

describe('沒設定目的地時，從行程內容判斷國家', () => {
    it('行程名稱有城市或國家', () => {
        expect(id({ title: '花蓮自駕 2 天 1 夜', currency: 'TWD' })).toBe('tw')
        expect(id({ title: '臺南吃三天' })).toBe('tw')
        expect(id({ title: '福岡五日', currency: 'TWD' })).toBe('jp')
        expect(guessDestination({ title: '澳門週末' })).toMatchObject({ id: 'custom', country: '澳門' })
    })
    it('名稱看不出來就看每一站，機場和車站不算', () => {
        const days = [{ events: [stop(25.08, 121.55, 'flight'), stop(25.04, 121.51, 'transport'), stop(33.59, 130.4)] }]
        expect(id({ title: '家族旅行', days })).toBe('jp')
        expect(id({ title: '家族旅行', days: [{ events: [{ location: '花蓮縣吉安鄉' }] }] })).toBe('tw')
    })
    it('名稱提到兩國時改看每一站', () => {
        expect(id({ title: '台北飛首爾', days: [{ events: [stop(37.56, 126.98)] }] })).toBe('kr')
    })
    it('只剩幣別：韓元算韓國；日圓、台幣、歐元不猜', () => {
        expect(id({ title: '家族旅行', currency: 'KRW' })).toBe('kr')
        for (const currency of ['JPY', 'TWD', 'EUR']) expect(id({ title: '家族旅行', currency })).toBeUndefined()
    })
})

describe('記帳頁的日本退稅卡片', () => {
    beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })
    const shown = async (title: string) => {
        const store = useTripStore()
        store.title = title
        store.days = []
        store.expenses = []
        delete store.settings.destination
        const w = shallowMount(AccountingDashboard)
        await flushPromises()
        return w.findComponent({ name: 'RefundCard' }).exists()
    }
    it('花蓮沒有，福岡有', async () => {
        expect(await shown('花蓮自駕 2 天 1 夜')).toBe(false)
        expect(await shown('福岡五日')).toBe(true)
    })
    it('自己設定的目的地優先', () => {
        const store = useTripStore()
        store.title = '花蓮自駕'
        store.setDestination({ id: 'jp', country: '', language: '', languageName: '' })
        expect(store.destination.id).toBe('jp')
    })
})
