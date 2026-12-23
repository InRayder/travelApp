import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { Event, Transport } from '../../stores/types'

vi.mock('../../services/routing', async (importOriginal) => ({
    ...await importOriginal<typeof import('../../services/routing')>(), getRoute: vi.fn(),
}))
vi.mock('../../services/routeShot', () => ({ readRouteShot: vi.fn() }))
vi.mock('../../utils/imageResize', () => ({ shrinkImageDataUrl: async (s: string) => s }))
import { getRoute } from '../../services/routing'
import { readRouteShot } from '../../services/routeShot'
import LegRoutePanel from '../event-edit/LegRoutePanel.vue'

const ev = (o: Partial<Event>): Event => ({ title: '', location: '', category: 'fun', time: '10:00', cost: 0, ...o })
const from = ev({ title: '博多駅', lat: 33.5902, lng: 130.4207 })
const to = ev({ title: '一蘭', time: '13:00', lat: 33.5931, lng: 130.4045 })
const old: Transport[] = [{ type: 'public', line: '機場線', cost: 210 }]

const render = async (props = {}) => {
    const w = mount(LegRoutePanel, {
        props: { from, to, canReadShot: true, transports: old, 'onUpdate:transports': (v: any) => w.setProps({ transports: v }), ...props },
        global: { stubs: { 'font-awesome-icon': true } },
    })
    await new Promise(r => setTimeout(r, 5))
    await flushPromises()
    return w
}

beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(getRoute).mockImplementation(async m => m === 'walk' ? { minutes: 21, km: 1.68, path: [] } : null)
})

describe('查路線', () => {
    it('按步行帶入分鐘、距離、出發時間，可以復原原本填的', async () => {
        const w = await render()
        expect(w.find('[data-test="route-walk"]').text()).toContain('21 分・1.7 公里')
        expect(w.find('[data-test="route-drive"]').text()).toContain('查不到')
        await w.find('[data-test="route-walk"]').trigger('click')
        expect(w.props('transports')).toEqual([{ type: 'walk', duration: 21, distanceKm: 1.68, dep: '12:39', arr: '13:00' }])
        await w.find('[data-test="route-undo"]').trigger('click')
        expect(w.props('transports')).toEqual(old)
    })

    it('截圖帶入取代交通段；讀不到時保留原本的並說明', async () => {
        const w = await render()
        const shoot = async () => {
            const input = w.find('[data-test="route-shot"]')
            Object.defineProperty(input.element, 'files', { value: [new File(['x'], 'a.png', { type: 'image/png' })], configurable: true })
            await input.trigger('change')
            await new Promise(r => setTimeout(r, 30))
            await flushPromises()
        }
        vi.mocked(readRouteShot).mockResolvedValueOnce([])
        await shoot()
        expect(w.find('[data-test="route-error"]').text()).toContain('讀不到路線')
        expect(w.props('transports')).toEqual(old)

        vi.mocked(readRouteShot).mockResolvedValueOnce([{ type: 'walk', duration: 4 }, { type: 'public', line: '空港線', platform: '2', dep: '09:10', duration: 5 }])
        await shoot()
        expect(w.props('transports')).toHaveLength(2)
        expect(w.props('transports')![1]).toMatchObject({ line: '空港線', platform: '2', arr: '09:15' })
    })

    it('沒座標時不查步行、開車，Google 地圖仍可用；沒開通 AI 不顯示截圖', async () => {
        vi.mocked(getRoute).mockClear()
        const w = await render({ to: ev({ location: '太宰府' }), canReadShot: false })
        expect(getRoute).not.toHaveBeenCalled()
        expect(w.find('[data-test="route-google"]').attributes('href')).toContain('travelmode=transit')
        expect(w.find('[data-test="route-shot"]').exists()).toBe(false)
    })
})
