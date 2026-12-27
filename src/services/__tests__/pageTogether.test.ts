// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

/** 假的雲端：一份文件、可以斷線，交易照順序做 */
const cloud = vi.hoisted(() => ({ doc: undefined as undefined | { body: string; rev: number }, online: true, subs: new Set<() => void>(), rows: new Map<string, unknown>() }))
vi.mock('../../utils/idb', () => {
    const store = () => ({ getAll: () => [...cloud.rows.values()], get: (k: string) => cloud.rows.get(k), put: (r: { key: string }) => cloud.rows.set(r.key, structuredClone(r)), delete: (k: string) => cloud.rows.delete(k) })
    return { openIdb: () => ({ read: async (_: string, f: (s: unknown) => unknown) => structuredClone(f(store())), write: async (_: string, f: (s: () => unknown) => void) => f(store) }) }
})
vi.mock('../firebase', () => ({ getFirebase: async () => ({ db: {} }) }))
vi.mock('firebase/firestore', () => ({
    doc: () => ({}),
    onSnapshot: (_: unknown, __: unknown, fn: (s: unknown) => void) => {
        const go = () => { if (cloud.online) fn({ data: () => cloud.doc, metadata: { fromCache: false } }) }
        cloud.subs.add(go); go()
        return () => cloud.subs.delete(go)
    },
    getDocFromServer: async () => { if (!cloud.online) throw new Error('offline'); return { data: () => cloud.doc } },
    runTransaction: async (_: unknown, f: (tx: unknown) => Promise<unknown>) => {
        if (!cloud.online) throw new Error('offline')
        const out = await f({ get: async () => ({ data: () => cloud.doc }), set: (_r: unknown, d: { body: string; rev: number }) => { cloud.doc = d } })
        cloud.subs.forEach(s => s())
        return out
    },
}))

import { lastTogether, openTogether, resumeTogether } from '../pageTogether'

const J = { trip: 't1', id: 'p_aaaaaa', room: 'r' + 'a'.repeat(20) }
type List = { items: { id: string; n?: number }[] }
const list = (...ids: string[]) => ({ items: ids.map(id => ({ id })) })
const ids = (v: unknown) => (v as List).items.map(i => i.id).sort().join()
/** 一支手機：畫面上的資料和它看到第幾版 */
async function phone(uid: string, o = {}) {
    const box = await openTogether(uid, J, o), first = box.load()
    const p = { box, data: first.value as unknown, ver: first.ver, save: (v: unknown) => { p.data = v; return box.save(JSON.stringify(v), p.ver) } }
    box.listen((v, n) => { p.data = structuredClone(v); p.ver = n })
    return p
}

describe('一起記', () => {
    beforeEach(() => { cloud.doc = undefined; cloud.online = true; cloud.subs.clear(); cloud.rows.clear() })

    it('一個人記了，另一個人的畫面跟著變', async () => {
        const a = await phone('a'), b = await phone('b')
        expect(a.data).toBeNull()
        a.save(list('x'))
        await a.box.send()
        expect(b.data).toEqual(list('x'))
    })
    it('同時記，兩筆都在；兩邊最後一樣', async () => {
        const a = await phone('a'), b = await phone('b')
        a.save(list('x')); b.save(list('y'))
        await Promise.all([a.box.send(), b.box.send()])
        await a.box.send(); await b.box.send()
        expect(ids(a.data)).toBe('x,y')
        expect(ids(b.data)).toBe('x,y')
        expect(ids(JSON.parse(cloud.doc!.body))).toBe('x,y')
    })
    it('頁面還沒看到新的就存，不會把別人的當成刪掉；看到以後刪才算', async () => {
        const a = await phone('a'), b = await phone('b'), old = b.ver
        a.save(list('x'))
        await a.box.send()
        // b 的頁面存的時候，手上還是舊的那一份
        b.box.save(JSON.stringify(list('y')), old)
        expect(ids(b.data)).toBe('x,y')
        b.save(list('y'))
        await b.box.send()
        expect(ids(a.data)).toBe('y')
    })
    it('沒網路先存在手機，頁面關了、連上後也會補送', async () => {
        const a = await phone('a')
        cloud.online = false
        a.save(list('x'))
        await a.box.close()
        expect(cloud.doc).toBeUndefined()
        cloud.online = true
        const b = await phone('b')
        b.save(list('y'))
        await b.box.send()
        await resumeTogether('a')
        expect(ids(b.data)).toBe('x,y')
    })
    it('封存後不能記，畫面換回共用的那一份', async () => {
        const a = await phone('a')
        a.save(list('x'))
        await a.box.send()
        const told = vi.fn(), b = await phone('b', { locked: () => true, onProblem: told })
        expect(b.save(list('x', 'y'))).toBe(false)
        expect(b.data).toEqual(list('x'))
        expect(told).toHaveBeenCalledOnce()
        await b.box.close()
        expect(ids(JSON.parse(cloud.doc!.body))).toBe('x')
    })
    it('停止一起記時，拿得回最後一份和自己還沒送的', async () => {
        const a = await phone('a')
        a.save(list('x'))
        await a.box.send()
        const b = await phone('b')
        cloud.online = false
        b.save(list('x', 'y'))
        await b.box.close()
        await expect(lastTogether('b', J)).rejects.toThrow()
        cloud.online = true
        expect(ids(await lastTogether('b', J))).toBe('x,y')
    })
})
