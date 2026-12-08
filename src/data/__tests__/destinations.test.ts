import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { resolveDestination } from '../destinations'
import { useTripStore } from '../../stores/trip'
import { useConversationStore } from '../../stores/conversations'

describe('resolveDestination', () => {
    it('沒設定的舊行程視為日本', () => {
        expect(resolveDestination(undefined)).toMatchObject({ id: 'jp', country: '日本', language: 'ja-JP', lang: 'ja', placeEn: 'Japan' })
    })
    it('預設清單加城市', () => {
        expect(resolveDestination({ id: 'kr', country: '', city: '釜山', language: '', languageName: '' }))
            .toMatchObject({ country: '韓國', languageName: '韓語', lang: 'ko', placeEn: '釜山, South Korea', placeZh: '釜山・韓國' })
    })
    it('自訂國家', () => {
        expect(resolveDestination({ id: 'custom', country: '捷克', language: 'en-US', languageName: '英語' }))
            .toMatchObject({ id: 'custom', country: '捷克', countryEn: '捷克', lang: 'en' })
    })
})

describe('setDestination', () => {
    beforeEach(() => {
        localStorage.clear()
        setActivePinia(createPinia())
    })
    it('換成韓國：加入韓元並設為預設幣別、保留其他設定', () => {
        const store = useTripStore()
        store.updateSettings({ timeFormat: '12h' })
        store.setDestination({ id: 'kr', country: '', city: '首爾', language: '', languageName: '' })
        expect(store.settings.destination).toEqual({ id: 'kr', country: '韓國', city: '首爾', language: 'ko-KR', languageName: '韓語' })
        expect(store.settings.currency).toBe('KRW')
        expect(store.currencies.KRW.symbol).toBe('₩')
        expect(store.settings.timeFormat).toBe('12h')
        expect(store.destination.placeEn).toBe('首爾, South Korea')
    })
    it('已有的幣別匯率不會被覆蓋', () => {
        const store = useTripStore()
        store.currencies = { JPY: { symbol: '¥', rate: 1, name: '日圓' }, TWD: { symbol: 'NT$', rate: 0.2, name: '台幣' } }
        store.setDestination({ id: 'tw', country: '', language: '', languageName: '' })
        expect(store.currencies.TWD.rate).toBe(0.2)
    })
})

describe('會話跟著語言', () => {
    beforeEach(() => {
        localStorage.clear()
        setActivePinia(createPinia())
    })
    it('日語顯示內建句子；韓語在翻譯前只有「我的對話」', () => {
        const conv = useConversationStore()
        expect(conv.categories.some(c => c.id === 'dining' && c.phrases.length > 0)).toBe(true)
        conv.setLang('ko')
        expect(conv.hasDefaultsForLang).toBe(false)
        expect(conv.categories.every(c => c.id === 'custom' || c.phrases.length === 0)).toBe(true)
        conv.setTranslatedDefaults('ko', { d1: '중국어 메뉴 있나요?' })
        expect(conv.hasDefaultsForLang).toBe(true)
        expect(conv.categories.find(c => c.id === 'dining')!.phrases).toEqual([expect.objectContaining({ id: 'd1', japanese: '중국어 메뉴 있나요?', lang: 'ko' })])
    })
    it('自訂句子只出現在自己的語言', () => {
        const conv = useConversationStore()
        conv.setLang('ko')
        conv.addCustomPhrase({ chinese: '謝謝', japanese: '감사합니다' })
        expect(conv.categories.find(c => c.id === 'custom')!.phrases).toHaveLength(1)
        conv.setLang('ja')
        expect(conv.categories.find(c => c.id === 'custom')!.phrases).toHaveLength(0)
        conv.addCustomPhrase({ chinese: '你好', japanese: 'Hola', lang: 'es' })
        conv.setLang('es')
        expect(conv.categories.find(c => c.id === 'custom')!.phrases[0].japanese).toBe('Hola')
    })
})
