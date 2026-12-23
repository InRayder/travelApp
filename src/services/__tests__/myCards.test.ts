import { beforeEach, describe, expect, it, vi } from 'vitest'

const setDoc = vi.fn()
const state = vi.hoisted(() => ({ user: null as { uid: string } | null }))
vi.mock('../firebase', () => ({ getFirebase: async () => ({ db: {} }) }))
vi.mock('../cloudSync', () => ({ getCloudUser: () => state.user }))
vi.mock('firebase/firestore', () => ({ doc: (_: unknown, ...p: string[]) => p.join('/'), setDoc: (...a: unknown[]) => setDoc(...a), serverTimestamp: () => 'now', deleteField: () => 'del' }))
import { applyCloudCards, myCards, saveCards, useCardsOf } from '../myCards'

const card = { id: 'a', name: 'A', rate: 3, fee: 1.5 }
beforeEach(() => { localStorage.clear(); setDoc.mockReset(); setDoc.mockResolvedValue(undefined); state.user = null; useCardsOf('') })

describe('我的信用卡存哪裡', () => {
    it('沒登入只存這台裝置；登入後雲端從沒存過就帶過去', async () => {
        await saveCards([card])
        expect(setDoc).not.toHaveBeenCalled()
        state.user = { uid: 'u' }
        useCardsOf('u')
        expect(myCards.cards).toEqual([])
        await applyCloudCards('u', undefined)
        expect(setDoc).toHaveBeenCalledWith('users/u', { cards: [card], payment: 'del', updatedAt: 'now' }, { merge: true })
        useCardsOf('')
        expect(myCards.cards).toEqual([])
    })
    it('雲端有的（就算是空的）以雲端為準', async () => {
        await saveCards([card])
        state.user = { uid: 'u' }
        useCardsOf('u')
        await applyCloudCards('u', [])
        expect(myCards.cards).toEqual([])
        expect(setDoc).not.toHaveBeenCalled()
    })
    it('雲端失敗會丟錯，但裝置上還在，下次會再試', async () => {
        state.user = { uid: 'u' }
        useCardsOf('u')
        setDoc.mockRejectedValueOnce(new Error('permission-denied'))
        await expect(saveCards([card])).rejects.toThrow()
        useCardsOf('u')
        expect(myCards.cards).toEqual([card])
        await applyCloudCards('u', undefined)
        expect(setDoc).toHaveBeenCalledTimes(2)
    })
})
