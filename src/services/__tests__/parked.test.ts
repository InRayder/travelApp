// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const saved = new Map<string, any>()
let failWith: { name: string } | null = null
const req = (result: unknown) => { const r: any = { result }; setTimeout(() => r.onsuccess?.()); return r }
const store = { getAll: () => req([...saved.values()]), put: (v: any) => { structuredClone(v); if (!failWith) saved.set(v.id, v) }, delete: (k: string) => { saved.delete(k) } }
vi.stubGlobal('indexedDB', { open: () => req({ transaction: () => {
    const tx: any = { error: failWith, objectStore: () => store }
    setTimeout(() => (failWith ? tx.onabort?.() : tx.oncomplete?.()))
    return tx
} }) })

import { addParked, deleteMyParked, parked, takeParked, undoTake, whereNow } from '../parked'

beforeEach(() => { saved.clear(); failWith = null; Object.assign(parked, { uid: '', list: [], taken: null }) })

describe('東西放哪', () => {
    it('記下來、拿到了、復原', async () => {
        await addParked({ kind: 'car', note: 'B2', pos: { lat: 1, lng: 2, acc: 3 } })
        expect(parked.list[0].note).toBe('B2')
        await takeParked(parked.list[0].id)
        expect(parked.list).toEqual([])
        expect(saved.size).toBe(0)
        await undoTake()
        expect(parked.list[0].note).toBe('B2')
        expect(saved.size).toBe(1)
        expect(parked.taken).toBeNull()
    })
    it('存不下時說清楚，不會顯示成已經記好', async () => {
        failWith = { name: 'QuotaExceededError' }
        await expect(addParked({ kind: 'bag', note: '307' })).rejects.toThrow('空間不夠')
        expect(parked.list).toEqual([])
    })
    it('刪除帳號只刪自己記的', async () => {
        await addParked({ kind: 'bag', note: '沒登入時記的' })
        parked.uid = 'me'
        await addParked({ kind: 'car', note: '我的' })
        await deleteMyParked('me')
        expect([...saved.values()].map(p => p.note)).toEqual(['沒登入時記的'])
    })
    it('沒開定位權限也不會卡住', async () => {
        vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: (_: unknown, no: () => void) => no() } })
        expect(await whereNow()).toBeNull()
        vi.unstubAllGlobals()
    })
})
