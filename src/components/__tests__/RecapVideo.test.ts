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
// 真的畫圖要 canvas，這裡只看流程
vi.mock('../recap/styles', () => ({ loadArtFonts: async () => {}, renderArtCard: () => ({ toDataURL: () => 'data:,' }), artFrames: () => () => {} }))
const { drawLandmarks } = vi.hoisted(() => ({ drawLandmarks: vi.fn() }))
vi.mock('../../services/landmarkAi', async (original) => ({ ...(await original<object>()), drawLandmarks }))
import { useTripStore } from '../../stores/trip'
import RecapShareModal from '../recap/RecapShareModal.vue'

const recap = { title: 'T', cover: '', empty: false, days: [{ index: 0, dateStr: '', stops: [{}], entries: [], photos: [] }], quotes: [], favorites: [], letdowns: [], spend: { count: 0 }, stats: {} } as any

async function open() {
    const w = mount(RecapShareModal, {
        props: { isOpen: false, recap, text: null, tripTitle: 'T', travelers: [], dateRange: '', money: (n: number) => `${n}`, myUid: 'me', tripId: 't1', city: '', aiConfig: null },
        global: { stubs: { 'font-awesome-icon': true, transition: false } },
    })
    await w.setProps({ isOpen: true })
    await flushPromises()
    await w.find('[data-test="recap-share-mode-video"]').trigger('click')
    await vi.waitFor(() => expect(w.find('[data-test="recap-video-make"]').attributes('disabled')).toBeUndefined())
    return w
}

beforeEach(() => {
    localStorage.clear()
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
        // 預設是桌上拼貼、標準速度，整格自己畫；最後一張是 QR Code
        expect(render.mock.calls[0][0]).toMatchObject({ cards: 4, sec: 4 })
        expect(render.mock.calls[0][0].frame).toBeTypeOf('function')
        await w.find('[data-test="recap-video-speed-slow"]').trigger('click')
        expect(w.find('[data-test="recap-video-done"]').exists()).toBe(false)
        await w.find('[data-test="recap-video-make"]').trigger('click')
        await vi.waitFor(() => expect(w.find('[data-test="recap-video-done"]').exists()).toBe(true))
        expect(render.mock.calls[1][0].sec).toBe(6)
        await w.find('[data-test="recap-share-theme-night"]').trigger('click')
        expect(w.find('[data-test="recap-video-done"]').exists()).toBe(false)
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:v')
    })

    it('QR Code 那張預設會放；取消勾選後，下次打開也不放，其他張照常勾好', async () => {
        const on = (w: Awaited<ReturnType<typeof open>>) => w.findAll('[data-test^="recap-share-card-"]').map(c => c.attributes('aria-pressed'))
        const w = await open()
        expect(on(w)).toEqual(['true', 'true', 'true', 'true'])
        await w.find('[data-test="recap-share-card-end"]').trigger('click')
        const again = await open()
        expect(on(again)).toEqual(['true', 'true', 'true', 'false'])
        await again.find('[data-test="recap-share-card-end"]').trigger('click')
        expect(on(await open())).toEqual(['true', 'true', 'true', 'true'])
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

describe('AI 畫景點', () => {
    it('沒開 AI 不出現；畫好會存起來、可以拿掉；選其他版型就收起來', async () => {
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
        const off = await open()
        expect(off.find('[data-test="recap-landmarks"]').exists()).toBe(false)

        useTripStore().settings.aiSettings = { apiKey: 'k' } as any
        const w = await open()
        drawLandmarks.mockRejectedValueOnce(new Error('AI 這次沒畫出來'))
        await w.find('[data-test="recap-landmarks-draw"]').trigger('click')
        await flushPromises()
        expect(w.find('[data-test="recap-landmarks-error"]').text()).toContain('沒畫出來')

        drawLandmarks.mockResolvedValueOnce([{ place: '小倉城', day: 0, shapes: [] }])
        await w.find('[data-test="recap-landmarks-draw"]').trigger('click')
        await flushPromises()
        expect(w.find('[data-test="recap-landmarks"]').text()).toContain('小倉城')
        expect(localStorage.getItem('easy_trip_landmarks_v1:t1')).toContain('小倉城')
        await w.find('[data-test="recap-landmark-remove"]').trigger('click')
        expect(localStorage.getItem('easy_trip_landmarks_v1:t1')).toBeNull()

        await w.find('[data-test="recap-share-theme-night"]').trigger('click')
        expect(w.find('[data-test="recap-landmarks"]').exists()).toBe(false)
    })
})
