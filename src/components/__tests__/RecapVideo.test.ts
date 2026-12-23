import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const { render } = vi.hoisted(() => ({ render: vi.fn() }))
vi.mock('../recap/recapVideo', () => ({ renderRecapVideo: render }))
vi.mock('../recap/recapMapShot', () => ({ renderMapShot: async () => null }))
vi.mock('../recap/recapCardDraw', () => ({
    COVER_MAP: { w: 1, h: 1 }, coverMapKey: () => 'c', mapShotKey: () => 'm', statsMapBox: () => ({ w: 1, h: 1 }),
    loadImage: async () => null, canvasToBlob: async () => new Blob(['x']), renderCard: () => ({ toDataURL: () => 'data:,' }),
}))
import RecapShareModal from '../recap/RecapShareModal.vue'

const recap = { title: 'T', cover: '', empty: false, days: [{ index: 0, dateStr: '', stops: [{}], entries: [], photos: [] }], quotes: [], favorites: [], letdowns: [], spend: { count: 0 }, stats: {} } as any

async function open() {
    const w = mount(RecapShareModal, {
        props: { isOpen: false, recap, text: null, tripTitle: 'T', travelers: [], dateRange: '', money: (n: number) => `${n}`, myUid: 'me' },
        global: { stubs: { 'font-awesome-icon': true, transition: false } },
    })
    await w.setProps({ isOpen: true })
    await flushPromises()
    await w.find('[data-test="recap-share-mode-video"]').trigger('click')
    await flushPromises()
    return w
}

beforeEach(() => {
    setActivePinia(createPinia())
    render.mockReset()
    URL.createObjectURL = vi.fn(() => 'blob:v')
    URL.revokeObjectURL = vi.fn()
})

describe('回顧影片', () => {
    it('做好先給預覽；改選項就丟掉重做', async () => {
        render.mockResolvedValue(new Blob(['v'], { type: 'video/mp4' }))
        const w = await open()
        expect(w.find('[data-test="recap-share-size-post"]').exists()).toBe(false)
        await w.find('[data-test="recap-video-make"]').trigger('click')
        await vi.waitFor(() => expect(w.find('[data-test="recap-video-done"]').exists()).toBe(true))
        expect(render.mock.calls[0][0].cards).toBe(3)
        await w.find('[data-test="recap-share-theme-night"]').trigger('click')
        expect(w.find('[data-test="recap-video-done"]').exists()).toBe(false)
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:v')
    })

    it('取消會停下來，不留錯誤；失敗會說怎麼辦', async () => {
        render.mockImplementationOnce(({ signal }: any) => new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason))))
        const w = await open()
        await w.find('[data-test="recap-video-make"]').trigger('click')
        await vi.waitFor(() => expect(render).toHaveBeenCalled())
        await w.find('[data-test="recap-video-cancel"]').trigger('click')
        await flushPromises()
        expect(w.text()).not.toContain('影片沒做完')

        vi.spyOn(console, 'warn').mockImplementation(() => {})
        render.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'VideoUnsupportedError' }))
        await w.find('[data-test="recap-video-make"]').trigger('click')
        await vi.waitFor(() => expect(w.text()).toContain('這個瀏覽器做不了影片'))
    })
})
