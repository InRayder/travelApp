// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, reactive } from 'vue'

const m = vi.hoisted(() => ({ box: null as any, set: null as any, auth: null as any }))
vi.mock('../myPages', () => ({ pagesBox: { get state() { return m.box }, set: (c: any) => m.set(c) } }))
vi.mock('../../stores/auth', () => ({ useAuthStore: () => m.auth }))
import { useConversationStore } from '../../stores/conversations'
import { MOVED_KEY, startPhraseSync } from '../phraseSync'

const settle = async () => { for (let i = 0; i < 6; i++) await nextTick() }
const body = (chinese: string, at: number) => JSON.stringify({ chinese, japanese: 'x', lang: 'ja', at })
const zh = () => useConversationStore().customPhrases.map(p => p.chinese)

beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    m.auth = reactive({ ready: true, user: { uid: 'amy' } })
    m.box = reactive({ docs: new Map(), who: 'amy', loaded: true, error: '' })
    m.set = vi.fn(async (c: Record<string, string | null>) => {
        await nextTick()
        const next = new Map(m.box.docs)
        for (const [k, v] of Object.entries(c)) if (v === null) next.delete(k); else next.set(k, v)
        m.box.docs = next
    })
})

describe('會話句跟著帳號走', () => {
    it('第一次：這台的和帳號裡的合在一起，順序不變，別的東西不動', async () => {
        const talk = useConversationStore()
        talk.customPhrases = [{ id: '1', chinese: '甲', japanese: 'x' }, { id: '2', chinese: '乙', japanese: 'x' }]
        talk.favoriteIds = ['d1']
        m.box.docs = new Map([['c_p.9', body('丙', 5)], ['p_page000', '{}']])
        startPhraseSync()
        await settle()
        expect(zh()).toEqual(['甲', '乙', '丙'])
        expect([...m.box.docs.keys()].sort()).toEqual(['c_f.d1', 'c_p.1', 'c_p.2', 'c_p.9', 'p_page000'])
        expect(localStorage.getItem(MOVED_KEY)).toBe('1')
    })
    it('加、改、刪、收藏都會存；連續加兩句不會少', async () => {
        const talk = useConversationStore()
        startPhraseSync()
        await settle()
        talk.addCustomPhrase({ chinese: '甲', japanese: 'x' })
        await nextTick()
        talk.addCustomPhrase({ chinese: '乙', japanese: 'x' })
        talk.toggleFavorite('d2')
        await settle()
        expect(zh()).toEqual(['甲', '乙'])
        expect(m.box.docs.size).toBe(3)
        talk.deleteCustomPhrase(talk.customPhrases[0].id)
        talk.toggleFavorite('d2')
        await settle()
        expect([...m.box.docs.values()].map(v => JSON.parse(v as string).chinese)).toEqual(['乙'])
    })
    it('別台裝置加的、刪的會跟著變，不會又存回去', async () => {
        localStorage.setItem(MOVED_KEY, '1')
        m.box.docs = new Map([['c_p.1', body('甲', 1)]])
        startPhraseSync()
        await settle()
        expect(zh()).toEqual(['甲'])
        m.box.docs = new Map([['c_p.2', body('乙', 2)], ['c_l.ko', '{"d1":"메뉴"}']])
        await settle()
        expect(zh()).toEqual(['乙'])
        expect(useConversationStore().translatedDefaults).toEqual({ ko: { d1: '메뉴' } })
        expect(m.set).not.toHaveBeenCalled()
    })
    it('還不知道是誰登入時先不動；換人就換成那個人的', async () => {
        localStorage.setItem(MOVED_KEY, '1')
        const talk = useConversationStore()
        talk.customPhrases = [{ id: '1', chinese: '甲', japanese: 'x' }]
        m.auth.ready = false
        m.box.who = ''
        startPhraseSync()
        await settle()
        expect(zh()).toEqual(['甲'])
        m.auth.ready = true
        await settle()
        expect(zh()).toEqual(['甲'])
        m.box.docs = new Map([['c_p.1', body('甲', 1)]])
        m.box.who = 'amy'
        await settle()
        expect(zh()).toEqual(['甲'])
        m.auth.user = null
        m.box.docs = new Map()
        m.box.who = ''
        await settle()
        expect(zh()).toEqual([])
        expect(m.set).not.toHaveBeenCalled()
    })
    it('箱子存不了：句子還在，下次再搬', async () => {
        const talk = useConversationStore()
        startPhraseSync()
        await settle()
        m.set = vi.fn(async () => { throw new Error('滿了') })
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        talk.addCustomPhrase({ chinese: '甲', japanese: 'x' })
        await settle()
        expect(zh()).toEqual(['甲'])
        expect(localStorage.getItem(MOVED_KEY)).toBeNull()
    })
})
