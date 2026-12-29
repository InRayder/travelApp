import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { effectScope, nextTick } from 'vue'
import { syncState } from '../../services/cloudSync'
import { ideaPool } from '../../services/ideaPool'
import { useTripListStore } from '../../stores/tripList'
import { useAuthStore } from '../../stores/auth'
import { alsoGone, companionText, saveText, scopeSheet, scopeVisible, startScope } from '../useScope'
import ScopeMark from '../../components/scope/ScopeMark.vue'
import ScopeSave from '../../components/scope/ScopeSave.vue'

const member = (uid: string, name: string) => ({ uid, name, role: 'editor' }) as unknown as (typeof syncState.members)[number]
const me = member('me', 'InRay'), mei = member('a', '小美'), kai = member('b', '阿凱'), an = member('c', '小安')
const open = (cloud: boolean) => {
    const list = useTripListStore()
    list.trips = [{ id: 't1', title: '九州', cloud }] as unknown as typeof list.trips
    list.activeTripId = 't1'
}
const global = { stubs: { 'font-awesome-icon': true } }

setActivePinia(createPinia())

describe('大家的／我的', () => {
    beforeEach(() => {
        localStorage.clear()
        useAuthStore().user = { uid: 'me', name: 'InRay' } as unknown as ReturnType<typeof useAuthStore>['user']
        syncState.tripId = 't1'
        syncState.members = []
        ideaPool.tripId = ''
        ideaPool.names = {}
        scopeSheet.value = ''
    })

    it('只有自己、或只在這台裝置：都不顯示', () => {
        open(true)
        syncState.members = [me]
        expect(scopeVisible.value).toBe(false)
        expect(alsoGone()).toBe('')
        expect(mount(ScopeMark, { props: { kind: 'all' }, global }).find('button').exists()).toBe(false)
        expect(mount(ScopeSave, { props: { kind: 'all' }, global }).find('p').exists()).toBe(false)
        open(false)
        syncState.members = [me, mei]
        expect(scopeVisible.value).toBe(false)
    })

    it('有人加入就顯示，寫旅伴的名字；退出後收起來', async () => {
        open(true)
        syncState.members = [me, mei, kai]
        expect(companionText.value).toBe('小美、阿凱')
        expect(alsoGone()).toBe('\n小美、阿凱那邊也會一起刪掉。')
        const w = mount(ScopeSave, { props: { kind: 'all' }, global })
        expect(w.text()).toContain('存了，小美、阿凱那邊也會跟著變')
        await w.find('button').trigger('click')
        expect(scopeSheet.value).toBe('all')
        syncState.members = [me, mei, kai, an]
        expect(saveText('seen')).toBe('小美等 3 人看得到')
        syncState.members = [me]
        await nextTick()
        expect(w.find('button').exists()).toBe(false)
    })

    it('換行程時還沒讀到新行程的成員：不拿上一趟的來用', () => {
        open(true)
        syncState.tripId = 'other'
        syncState.members = [me, mei]
        expect(scopeVisible.value).toBe(false)
    })

    it('範例行程用示範的旅伴', () => {
        open(false)
        ideaPool.tripId = 't1'
        ideaPool.names = { x: '小美', y: '阿凱' }
        expect(companionText.value).toBe('小美、阿凱')
    })

    it('有人加入時說一聲，每趟只說一次；範例行程不說', async () => {
        const tell = vi.fn()
        const scope = effectScope()
        open(false)
        ideaPool.tripId = 't1'
        ideaPool.names = { x: '小美' }
        scope.run(() => startScope(tell))
        expect(tell).not.toHaveBeenCalled()
        open(true)
        syncState.members = [me, mei]
        await nextTick()
        expect(tell).toHaveBeenCalledTimes(1)
        expect(tell.mock.calls[0][0]).toContain('小美也在這趟')
        syncState.members = [me]
        await nextTick()
        syncState.members = [me, kai]
        await nextTick()
        expect(tell).toHaveBeenCalledTimes(1)
        scope.stop()
    })
})
