import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import PastWishesModal from '../passport/PastWishesModal.vue'
import { useTripStore } from '../../stores/trip'
import { passport } from '../../services/passport'
import type { PassportEntry } from '../../utils/passport'

const trip = (over: Partial<PassportEntry>): PassportEntry => ({
    v: 1, title: '九州冬季', country: 'jp', countryName: '日本', cities: [], start: '2025-12-13', end: '2025-12-17', days: 5, spots: 0, km: 0, path: [],
    liked: [], disliked: [], wishlist: [], spotsPerDay: 0, moments: [], drive: false, diaryDays: 0, expenses: 0, updatedAt: '', ...over,
})

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    passport.local = {
        a: trip({ wishlist: [{ name: '門司港', desc: '', tags: [], must: true }, { name: '柳川遊船', desc: '', tags: [], must: false }, { name: '太宰府', desc: '', tags: [], must: false }] }),
        b: trip({ title: '首爾', country: 'kr', countryName: '韓國', wishlist: [{ name: '廣藏市場', desc: '', tags: [], must: false }] }),
    }
})

describe('從過去的行程帶入', () => {
    it('預設只列同國家、跳過已有的攻略，勾選後加進攻略', async () => {
        const store = useTripStore()
        store.initBlankTrip('t1', '再訪九州')
        store.settings.destination = { id: 'jp', country: '日本', city: '', language: 'ja-JP', languageName: '日語' }
        store.attractionGuides = { 太宰府: { id: 'g', color: '', icon: '', desc: '', tags: [], highlights: [], tips: '', location: { name: '太宰府' }, status: 'want_to_go' } }
        const w = mount(PastWishesModal, { props: { isOpen: false }, global: { stubs: { 'font-awesome-icon': true, transition: false } } })
        await w.setProps({ isOpen: true })
        const text = w.find('[data-test="past-wishes"]').text()
        expect(text).toContain('門司港')
        expect(text).toContain('柳川遊船')
        expect(text).not.toContain('廣藏市場')
        expect(w.findAll('[data-test^="past-wish-"]')).toHaveLength(2)
        // 一定要的先勾好
        expect(w.find('[data-test="past-wishes-add"]').text()).toContain('（1）')
        await w.find('[data-test="past-wishes-scope-all"]').trigger('click')
        expect(w.find('[data-test="past-wishes"]').text()).toContain('廣藏市場')
        await w.find('[data-test="past-wishes-add"]').trigger('click')
        expect(store.attractionGuides['門司港']).toMatchObject({ status: 'want_to_go', user_notes: '上次「九州冬季」沒去成（當時標一定要）' })
        expect(store.attractionGuides['柳川遊船']).toBeUndefined()
        expect(w.emitted('close')).toBeTruthy()
    })
})
