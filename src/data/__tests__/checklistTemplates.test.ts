import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { buildTemplate, detectCtx, seasonOf, type TemplateCtx } from '../checklistTemplates'
import { EXAMPLE_TRIP } from '../exampleTrip'
import type { Day } from '../../stores/types'
import { useTripStore } from '../../stores/trip'
import ChecklistTemplateModal from '../../components/ChecklistTemplateModal.vue'
import OwnerChip from '../../components/checklist/OwnerChip.vue'

const base: TemplateCtx = { dest: 'jp', season: 'winter', days: 5, people: 3, kids: false, elders: false, drive: false, onsen: false, flight: true, beach: false }
const texts = (c: Partial<TemplateCtx>) => buildTemplate({ ...base, ...c }).map(i => i.text)

beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()) })

describe('智慧清單範本', () => {
    it('季節：南半球反過來', () => {
        expect(seasonOf('2027-01-04', 'jp')).toBe('winter')
        expect(seasonOf('2027-01-04', 'au')).toBe('summer')
        expect(seasonOf('2027-07-01', 'jp')).toBe('summer')
    })

    it('從行程猜情境：九州範例有溫泉', () => {
        const c = detectCtx({ dest: 'jp', startDate: '2027-01-04', days: EXAMPLE_TRIP.days as Day[], people: 3 })
        expect(c).toMatchObject({ season: 'winter', days: 5, people: 3, onsen: true, flight: true })
    })

    it('依目的地、季節、旅伴推薦', () => {
        const jp = texts({})
        expect(jp).toContain('填 Visit Japan Web（入境、海關 QR code）')
        expect(jp).toContain('羽絨外套')
        expect(jp.some(t => t.startsWith('轉接頭'))).toBe(false)
        expect(texts({ dest: 'kr' }).some(t => t.startsWith('轉接頭（C/F 型、220V'))).toBe(true)
        expect(texts({ season: 'summer' })).toContain('防曬乳')
        expect(texts({ kids: true })).toContain('兒童退燒藥、體溫計')
        expect(texts({ drive: true })).toContain('準備駕照日文譯本（台灣駕照在日本開車要帶）')
        expect(texts({ dest: 'tw', flight: false })).not.toContain('護照')
        expect(texts({ people: 1 })).not.toContain('急救包（OK 繃、消毒）')
        expect(new Set(jp).size).toBe(jp.length)
    })

    it('加入清單：分到對應分類、已在清單的不重複；可以指定誰帶', async () => {
        const store = useTripStore()
        store.initBlankTrip('t1', '測試')
        store.startDate = '2027-01-04'
        store.travelers = ['a', 'b']
        store.travelerNames = { a: '小美', b: '阿凱' }
        const w = mount(ChecklistTemplateModal, { props: { isOpen: true }, global: { stubs: { 'font-awesome-icon': true, transition: false } } })
        expect(w.text()).toContain('檢查護照效期')
        await w.find('[data-test="tpl-add"]').trigger('click')
        const names = store.checklists.map(c => c.name)
        expect(names[0]).toBe('行前準備')
        expect(names).toEqual(expect.arrayContaining(['證件與錢', '共用物品（誰帶）']))
        const pre = store.checklists.find(c => c.id === 'pre-trip')!
        expect(pre.items.some(i => i.text.includes('Visit Japan Web'))).toBe(true)
        const total = store.checklists.flatMap(c => c.items).length
        expect(store.addChecklistTemplate([{ name: '證件與錢', items: ['護照'] }])).toBe(0)
        expect(store.checklists.flatMap(c => c.items).length).toBe(total)

        const shared = store.checklists.find(c => c.name === '共用物品（誰帶）')!
        const item = shared.items[0]
        const chip = mount(OwnerChip, { props: { owner: undefined, label: item.text }, global: { stubs: { 'font-awesome-icon': true } } })
        expect(chip.findAll('option').map(o => o.text())).toEqual(['沒指定', '小美', '阿凱'])
        store.setChecklistOwner(shared.id, item.id, 'b')
        expect(shared.items[0].owner).toBe('b')
        store.setChecklistOwner(shared.id, item.id, null)
        expect(shared.items[0].owner).toBeUndefined()
    })
})
