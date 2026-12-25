// @vitest-environment jsdom
/**
 * 手札、印章在兩台裝置之間備份。
 * 平常用記憶體裡的假雲端；有開 Firestore 模擬器時（FIRESTORE_EMULATOR_HOST）改跑真的規則和 SDK。
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { JournalBook, JournalPage } from '../../utils/journal'
import type { Stamp } from '../stampBox'

const EMU = !!process.env.FIRESTORE_EMULATOR_HOST
const cloud = vi.hoisted(() => ({ docs: new Map<string, any>(), down: false, db: null as any, clock: 1000 }))
vi.mock('../firebase', () => ({ isCloudConfigured: true, firebaseConfig: {}, getFirebase: async () => { if (cloud.down) throw new Error('offline'); return { db: cloud.db } } }))
vi.mock('firebase/firestore', async orig => {
    if (process.env.FIRESTORE_EMULATOR_HOST) return orig<object>()
    const D = cloud.docs, STAMP = Symbol('ts')
    const path = (a: any[]) => a.map(x => (typeof x === 'string' ? x : x?.path)).filter(Boolean).join('/')
    const snap = (p: string) => ({ id: p.split('/').pop(), ref: { path: p }, exists: () => D.has(p), data: () => D.get(p) })
    const set = (r: any, v: any) => D.set(r.path, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === STAMP ? { toMillis: ((n: number) => () => n)(cloud.clock += 120_000) } : x])))
    const get = async (r: any) => { if (cloud.down) throw new Error('offline'); return snap(r.path) }
    const ops = { set, delete: (r: any) => D.delete(r.path), update: (r: any, v: any) => D.set(r.path, { ...D.get(r.path), ...v }) }
    return {
        doc: (...a: any[]) => ({ path: path(a) }), collection: (...a: any[]) => ({ path: path(a) }),
        getDoc: get, getDocFromServer: get,
        getDocsFromServer: async (q: any) => {
            if (cloud.down) throw new Error('offline')
            return { docs: [...D.keys()].filter(k => k.startsWith(`${q.path}/`) && !k.slice(q.path.length + 1).includes('/')).map(snap).filter(d => !q.after || d.data().up.toMillis() > q.after) }
        },
        query: (c: any, ...o: any[]) => ({ path: c.path, after: o.find(x => x.after)?.after }), where: (_f: string, _o: string, v: any) => ({ after: v.toMillis() }), orderBy: () => ({}),
        Timestamp: { fromMillis: (n: number) => ({ toMillis: () => n }) }, serverTimestamp: () => STAMP,
        runTransaction: async (_db: any, fn: any) => { if (cloud.down) throw new Error('offline'); return fn({ get, ...ops }) },
        writeBatch: () => { const todo: (() => void)[] = []; return { delete: (r: any) => todo.push(() => ops.delete(r)), commit: async () => todo.forEach(f => f()) } },
        Bytes: { fromBase64String: (s: string) => ({ toBase64: () => s }) },
    }
})

/** 一台裝置：自己的 IndexedDB、localStorage 和程式 */
function fakeIdb() {
    const all: Record<string, Map<string, any>> = {}
    const req = (result: unknown) => { const r: any = { result }; setTimeout(() => r.onsuccess?.()); return r }
    const copy = (v: any) => (v === undefined ? v : JSON.parse(JSON.stringify(v)))
    return { open: (name: string) => {
        const m = (n: string) => (all[`${name}/${n}`] ||= new Map())
        const store = (n: string) => ({
            get: (k: string) => req(copy(m(n).get(k))), getAll: () => req([...m(n).values()].map(copy)), getAllKeys: () => req([...m(n).keys()]),
            index: () => ({ getAll: (t: string) => req([...m(n).values()].filter(r => r.tripId === t).map(copy)) }),
            put: (v: any) => { m(n).set(n === 'books' ? v.tripId : v.key || v.id, copy(v)) }, delete: (k: string) => { m(n).delete(k) },
        })
        return req({ transaction: () => { const tx: any = { objectStore: store }; setTimeout(() => tx.oncomplete?.()); return tx } })
    } }
}
function fakeStorage() {
    const m = new Map<string, string>()
    return new Proxy({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) }, key: (i: number) => [...m.keys()][i] ?? null, clear: () => m.clear() } as any, { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) })
}
async function device(uid = 'u1') {
    const idb = fakeIdb(), ls = fakeStorage()
    const use = () => { vi.stubGlobal('indexedDB', idb); vi.stubGlobal('localStorage', ls) }
    use()
    vi.resetModules()
    const { createPinia, setActivePinia } = await import('pinia')
    setActivePinia(createPinia())
    const { useAuthStore } = await import('../../stores/auth')
    const auth = useAuthStore(), j = await import('../journal'), s = await import('../stampBox')
    const login = async (id: string) => { auth.user = (id ? { uid: id } : null) as never; await new Promise(r => setTimeout(r, 20)); await s.syncStamps() }
    s.startStamps()
    if (uid) await login(uid)
    /** 在這台裝置上做事 */
    const on = async <T>(fn: () => Promise<T>): Promise<T> => { use(); return fn() }
    return { j, s, on, login: (id: string) => on(() => login(id)) }
}

const JID = 'u1:t1', IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='
const page = (id: string, file = '', o: Partial<JournalPage> = {}): JournalPage => ({ id, name: id, paper: 'dot', items: file ? [{ id: `i${file}`, t: 'photo', file, cap: '', frame: 'pola', x: 1, y: 1, s: 1, r: 0 }] : [], ...o })
const book = (pages: JournalPage[]): JournalBook => ({ tripId: JID, v: 1, pages, updatedAt: new Date().toISOString() })
const stamp = (id: string, name: string): Stamp => ({ id, name, date: '2027-01-04', frame: 'round', ink: '#B5302A', art: 'data:,a', image: 'data:,i', createdAt: `2027-01-04T00:00:00.00${id.length}Z` })
const tick = () => new Promise(r => setTimeout(r, 5))

let env: any
beforeAll(async () => {
    if (!EMU) return
    const { initializeTestEnvironment } = await import('@firebase/rules-unit-testing'), { readFileSync } = await import('node:fs')
    env = await initializeTestEnvironment({ projectId: 'demo-easytrip', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } })
    cloud.db = env.authenticatedContext('u1').firestore()
})
beforeEach(async () => { cloud.docs.clear(); cloud.down = false; if (EMU) await env.clearFirestore() })
afterAll(() => env?.cleanup())

describe('手札備份', () => {
    it('手機做的手札，換一台登入就看得到，照片也在；刪掉的照片雲端也清掉', async () => {
        const phone = await device(), pc = await device()
        await phone.on(async () => {
            await phone.j.saveJournalFile(JID, 'f1', IMG)
            await phone.j.saveBook(book([page('c', '', { cover: true }), page('p1', 'f1')]))
            await phone.j.pushJournal(JID)
            expect(phone.j.journalBackup.state).toBe('ok')
        })
        await pc.on(async () => {
            expect(await pc.j.hasJournal(JID)).toBe(true)
            expect(await pc.j.pullJournal(JID)).toBe(true)
            const got = await pc.j.loadJournal(JID)
            expect(got.book!.pages.map(p => p.id)).toEqual(['c', 'p1'])
            expect(got.files.get('f1')).toBe(IMG)
            await pc.j.saveBook(book([got.book!.pages[0], page('p1')]))
            await pc.j.pushJournal(JID)
            await pc.j.pullJournal(JID)
        })
        await phone.on(async () => {
            expect(await phone.j.pullJournal(JID)).toBe(false)
            expect((await phone.j.loadJournal(JID)).book!.pages[1].items).toEqual([])
        })
        const { readCloudFile } = await import('../journalCloud')
        expect(await readCloudFile('u1', 't1', 'f1')).toBeNull()
    })
    it('沒網路時先存在這台；連上後送出，比較晚改的那一頁留下', async () => {
        const a = await device(), b = await device()
        await a.on(async () => { await a.j.saveBook(book([page('c', '', { cover: true }), page('p1'), page('p2')])); await a.j.pushJournal(JID) })
        await b.on(async () => { await b.j.pullJournal(JID) })
        cloud.down = true
        await a.on(async () => {
            await a.j.saveBook(book([page('c', '', { cover: true }), page('p1', '', { name: 'A 早改' }), page('p2', '', { name: 'A 改' })]))
            await a.j.pushJournal(JID)
            expect(a.j.journalBackup.state).toBe('wait')
        })
        cloud.down = false
        await tick()
        await b.on(async () => { await b.j.saveBook(book([page('c', '', { cover: true }), page('p1', '', { name: 'B 晚改' }), page('p2')])); await b.j.pushJournal(JID) })
        await a.on(async () => {
            await a.j.pushJournal(JID)
            await a.j.pullJournal(JID)
            expect((await a.j.loadJournal(JID)).book!.pages.map(p => p.name)).toEqual(['c', 'B 晚改', 'A 改'])
        })
    })
    it('已經打開在編輯：晚到的雲端版本不會動存好的書', async () => {
        const a = await device(), b = await device()
        await a.on(async () => { await a.j.saveBook(book([page('c', '', { cover: true, name: '雲端' })])); await a.j.pushJournal(JID) })
        await b.on(async () => {
            await b.j.saveBook(book([page('x', 'f9', { cover: true, name: '這台' })]))
            b.j.holdJournal(JID)
            await b.j.pullJournal(JID, () => false)
            await b.j.pushJournal(JID)
            expect(b.j.journalBackup.state).toBe('wait')
            expect((await b.j.loadJournal(JID)).book!.pages.map(p => p.name)).toEqual(['這台'])
            // 關上手札後合起來再送
            b.j.holdJournal('')
            await b.j.pushJournal(JID)
            expect((await b.j.loadJournal(JID)).book!.pages.filter(p => p.cover).map(p => p.name)).toEqual(['雲端'])
        })
    })
    it('登入後把以前做的補送上去；刪除行程時雲端也刪乾淨', async () => {
        const a = await device()
        await a.on(async () => {
            await a.j.saveJournalFile(JID, 'f1', IMG)
            await a.j.saveBook(book([page('c', 'f1', { cover: true })]))
            await a.j.backupJournals('u1', ['t2'])
            const { hasCloudBook, readCloudFile } = await import('../journalCloud')
            expect(await hasCloudBook('u1', 't1')).toBe(false)
            await a.j.backupJournals('u1', ['t1'])
            expect(await hasCloudBook('u1', 't1')).toBe(true)
            await a.j.deleteJournalCloud('t1', 'u1')
            expect(await hasCloudBook('u1', 't1')).toBe(false)
            expect(await readCloudFile('u1', 't1', 'f1')).toBeNull()
        })
    })
})

describe('印章備份', () => {
    const names = (d: Awaited<ReturnType<typeof device>>) => d.s.stampBox.list.map(s => s.name).sort()
    it('登入前做的印章歸給登入的帳號，另一台看得到；改名和刪除也會過去', async () => {
        const a = await device(''), b = await device()
        await a.on(async () => { await a.s.saveStamp(stamp('s1', '小倉城')); await a.s.saveStamp(stamp('s22', '門司港')) })
        await a.login('u1')
        expect(a.s.stampBox.backup).toBe('ok')
        await b.on(async () => { await b.s.syncStamps(); expect(names(b)).toEqual(['小倉城', '門司港'].sort()); await tick(); await b.s.saveStamp(stamp('s1', '改過')); await b.s.deleteStamp('s22'); await b.s.syncStamps() })
        await a.on(async () => { await a.s.syncStamps(); expect(names(a)).toEqual(['改過']) })
    })
    it('換人登入看不到別人的；登出後也看不到帳號的印章', async () => {
        const a = await device()
        await a.on(async () => { await a.s.saveStamp(stamp('s1', '我的')); await a.s.syncStamps() })
        cloud.down = true
        await a.login('u2')
        await a.on(() => a.s.loadStamps())
        expect(names(a)).toEqual([])
        await a.login('')
        expect(names(a)).toEqual([])
        cloud.down = false
        await a.login('u1')
        expect(names(a)).toEqual(['我的'])
    })
    it('沒網路時刪掉的，連上後雲端也會刪', async () => {
        const a = await device(), b = await device()
        await a.on(async () => { await a.s.saveStamp(stamp('s1', '塔')); await a.s.syncStamps(); cloud.down = true; await tick(); await a.s.deleteStamp('s1'); await a.s.syncStamps(); expect(a.s.stampBox.backup).toBe('wait'); cloud.down = false; await a.s.syncStamps() })
        await b.on(async () => { await b.s.syncStamps(); expect(names(b)).toEqual([]) })
    })
})
