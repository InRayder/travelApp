import { describe, expect, it } from 'vitest'
import type { ChecklistCategory, Guide } from '../stores/types'
import type { GuideChange, ListChange } from './listProposal'
import { applyChanges, viewChange, type ProposalChange } from './tripProposal'

const trip = () => ({
    startDate: '2027-01-04', days: [{ dateStr: '', events: [] }], backups: [],
    attractionGuides: {
        一蘭: {
            id: 'g1', color: 'c', icon: 'fa-solid fa-utensils', desc: '拉麵', tags: [], highlights: ['加麵'], done: ['加麵'], tips: '早上去', original_url: '', thumbnail_url: 'pic',
            location: { name: '博多', coordinates: [33.5, 130.4], google_maps_id: 'm' }, user_notes: '想吃', status: 'want_to_go',
        } as Guide,
    } as Record<string, Guide>,
    checklists: [
        { id: 'pre-trip', name: '行前準備', items: [{ id: '1', text: '檢查護照', checked: false }] },
        { id: 'checkout', name: '退房前', items: [{ id: '1', text: '充電器', checked: false, owner: 'amy' }] },
    ] as ChecklistCategory[],
})
const guide = (set: any, was: any = {}): GuideChange => ({ type: 'guide', op: 'update', name: '一蘭', was, set })
const item = (set: any, more = {}): ListChange => ({ type: 'list', op: 'update', list: '退房前', listId: 'checkout', itemId: '1', was: { text: '充電器', checked: false }, set, ...more })
const add = (list: string, text: string, link?: string): ListChange => ({ type: 'list', op: 'add', list, set: { text, link } })

describe('攻略', () => {
    it('只列不一樣的；筆記、照片、打過勾的重點不動', () => {
        const t = trip(), c = guide({ tips: '24 小時', desc: '拉麵', highlights: ['加麵', '替玉'] }, { tips: '早上去', desc: '拉麵', highlights: ['加麵'] })
        expect(viewChange(t, c)).toMatchObject({ type: 'update', title: '一蘭', where: '攻略', state: 'ok', lines: [{ label: '重點', from: '加麵', to: '加麵\n替玉' }, { label: '提醒', from: '早上去', to: '24 小時' }] })
        const r = applyChanges(t, [c])
        expect(r.attractionGuides['一蘭']).toMatchObject({ id: 'g1', tips: '24 小時', user_notes: '想吃', thumbnail_url: 'pic', done: ['加麵'], icon: 'fa-solid fa-utensils' })
        expect(t.attractionGuides['一蘭'].tips).toBe('早上去')
        expect(viewChange(r, c).state).toBe('same')
    })

    it('後來有人改過、已經刪掉，認得出來', () => {
        expect(viewChange(trip(), guide({ tips: '新的' }, { tips: '提的時候是這樣' })).state).toBe('changed')
        expect(viewChange({ days: [], attractionGuides: {} }, guide({ tips: '新的' })).state).toBe('missing')
        expect(applyChanges({ ...trip(), attractionGuides: {} }, [guide({ tips: '新的' })]).attractionGuides).toEqual({})
    })

    it('換地點會拿掉舊圖釘；標成去過了', () => {
        const c = guide({ place: '天神', visited: true }, { place: '博多', visited: false }), t = trip()
        expect(viewChange(t, c).lines.map(l => [l.label, l.to])).toEqual([['狀態', '去過了'], ['地點', '天神'], ['圖釘', '']])
        expect(applyChanges(t, [c]).attractionGuides['一蘭']).toMatchObject({ location: { name: '天神' }, status: 'visited' })
        expect(applyChanges(t, [c]).attractionGuides['一蘭'].location.coordinates).toBeUndefined()
    })

    it('加新的：預設想去；同名不會蓋掉；奇怪的網址不收；叫 constructor 也不會誤判', () => {
        const make = (name: string, set = {}): ProposalChange => ({ type: 'guide', op: 'add', name, set })
        const r = applyChanges(trip(), [make('門司港', { category: 'shop', lat: 33.9, lng: 130.9, link: 'https://a.test/x' }), make('一蘭', { desc: '蓋掉' }), make('constructor', { link: 'javascript:alert(1)' })])
        expect(r.attractionGuides['門司港']).toMatchObject({ status: 'want_to_go', icon: 'fa-solid fa-bag-shopping', original_url: 'https://a.test/x', location: { coordinates: [33.9, 130.9] } })
        expect(r.attractionGuides['一蘭'].desc).toBe('拉麵')
        expect(viewChange(trip(), make('一蘭')).state).toBe('same')
        expect(r.attractionGuides['constructor']).toMatchObject({ original_url: '', status: 'want_to_go' })
    })

    it('把想去的排進行程：同名的站自動連到攻略', () => {
        const r = applyChanges(trip(), [{ type: 'add', day: 0, set: { title: '一蘭', time: '12:00', category: 'food' } }, { type: 'add', day: 0, set: { title: '別家', time: '13:00' } }])
        expect(r.days[0].events.map(e => e.linkedGuide)).toEqual(['一蘭', undefined])
    })
})

describe('清單', () => {
    it('沒有的清單會新增，行前準備用固定編號；已經有的跳過', () => {
        const all = [add('衣物', '發熱衣'), add('衣物', '發熱 衣'), add('行前準備', '檢查護照'), add('購物清單', '眼藥水', 'https://a.test/x')]
        expect(viewChange(trip(), all[0])).toMatchObject({ where: '清單：衣物（新的）', state: 'ok' })
        expect(viewChange(trip(), all[2]).state).toBe('same')
        const r = applyChanges(trip(), all)
        expect(r.checklists.map(l => [l.name, l.items.length])).toEqual([['行前準備', 1], ['退房前', 1], ['衣物', 1], ['購物清單', 1]])
        expect(r.checklists[3].items[0]).toMatchObject({ text: '眼藥水', checked: false, link: 'https://a.test/x' })
        expect(applyChanges({ ...trip(), checklists: [] }, [add('行前準備', '簽證')]).checklists[0].id).toBe('pre-trip')
    })

    it('打勾、改字、換清單：誰帶的留著，編號撞到會換新的；原本的不會被改到', () => {
        const t = trip(), c = item({ checked: true, text: '充電器和線', list: '行前準備' })
        expect(viewChange(t, c)).toMatchObject({ where: '清單：退房前', state: 'ok', lines: [{ label: '名稱' }, { label: '狀態', from: '還沒打勾', to: '打勾' }, { label: '清單', from: '退房前', to: '行前準備' }] })
        const [pre, out] = applyChanges(t, [c]).checklists
        expect(out.items).toEqual([])
        expect(pre.items[1]).toMatchObject({ text: '充電器和線', checked: true, owner: 'amy' })
        expect(pre.items[1].id).not.toBe('1')
        expect(t.checklists[1].items[0].checked).toBe(false)
    })

    it('拿掉；後來改過、已經不在的認得出來', () => {
        const c: ListChange = { type: 'list', op: 'remove', list: '退房前', listId: 'checkout', itemId: '1', was: { text: '充電器', checked: false } }, t = trip()
        expect(applyChanges(t, [c]).checklists[1].items).toEqual([])
        t.checklists[1].items[0].checked = true
        expect(viewChange(t, c).state).toBe('changed')
        t.checklists.pop()
        expect(viewChange(t, c).state).toBe('missing')
    })
})
