import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

const calls: string[] = []
const fbUser = {
    uid: 'u1',
    metadata: { lastSignInTime: new Date().toUTCString() },
    delete: vi.fn(async () => { calls.push('deleteUser') })
}
const reauth = vi.fn(async () => { calls.push('reauth') })

vi.mock('../../services/firebase', () => ({
    isCloudConfigured: true,
    getFirebase: async () => ({ auth: { currentUser: fbUser }, db: {}, app: {} })
}))
vi.mock('firebase/auth', () => ({
    GoogleAuthProvider: class { setCustomParameters() {} },
    reauthenticateWithPopup: (...a: unknown[]) => reauth(...(a as [])),
}))
vi.mock('../../services/cloudSync', () => ({
    clearSyncRecords: vi.fn(),
    deleteAllOwnedCloudTrips: vi.fn(async () => { calls.push('deleteTrips'); return 2 }),
    localOnlyTrips: () => [],
    setCloudUser: vi.fn(),
    syncActiveTrip: vi.fn(),
    watchCloudTrips: vi.fn(async () => [])
}))

vi.mock('../../services/payProfile', () => ({
    deleteMyProfile: vi.fn(async () => { calls.push('deleteProfile') })
}))

vi.mock('../../services/passport', () => ({
    deleteMyPassport: vi.fn(async () => { calls.push('deletePassport') })
}))

vi.mock('../../services/members', () => ({
    leaveAllSharedTrips: vi.fn(async () => { calls.push('leaveShared'); return 1 })
}))

import { useAuthStore } from '../auth'

beforeEach(() => {
    setActivePinia(createPinia())
    calls.length = 0
    reauth.mockClear()
})

describe('刪除帳號', () => {
    it('剛登入：直接刪雲端行程再刪帳號', async () => {
        fbUser.metadata.lastSignInTime = new Date().toUTCString()
        const auth = useAuthStore()
        auth.user = { uid: 'u1', name: 'A', photoURL: '', provider: 'google.com' }
        expect(await auth.needsReauthForDelete()).toBe(false)
        expect(await auth.deleteAccount()).toBe(true)
        expect(calls).toEqual(['leaveShared', 'deleteTrips', 'deleteProfile', 'deletePassport', 'deleteUser'])
    })

    it('登入很久了：先重新確認身分，取消就什麼都不刪', async () => {
        fbUser.metadata.lastSignInTime = new Date(Date.now() - 3600_000).toUTCString()
        const auth = useAuthStore()
        auth.user = { uid: 'u1', name: 'A', photoURL: '', provider: 'google.com' }
        expect(await auth.needsReauthForDelete()).toBe(true)
        reauth.mockImplementationOnce(async () => { throw Object.assign(new Error('x'), { code: 'auth/popup-closed-by-user' }) })
        expect(await auth.deleteAccount()).toBe(false)
        expect(calls).toEqual([])

        expect(await auth.deleteAccount()).toBe(true)
        expect(calls).toEqual(['reauth', 'leaveShared', 'deleteTrips', 'deleteProfile', 'deletePassport', 'deleteUser'])
    })
})
