import { beforeEach, describe, expect, it, vi } from 'vitest'

const proxyGenerate = vi.fn()
vi.mock('../aiProxy', async (importOriginal) => ({
    ...await importOriginal<typeof import('../aiProxy')>(),
    proxyGenerate: (...args: unknown[]) => proxyGenerate(...args),
}))
import { cleanTime, readRouteShot } from '../routeShot'
import { dataUrlToAiImage } from '../geminiClient'

const image = dataUrlToAiImage('data:image/jpeg;base64,AAAA')
const answer = (o: unknown) => proxyGenerate.mockResolvedValue({ text: JSON.stringify(o) })

describe('路線截圖', () => {
    beforeEach(() => proxyGenerate.mockReset())

    it('整理每一段：時間補零、看不到的數字不亂填、丟掉不認得的方式', async () => {
        answer({ isRoute: true, segments: [
            { type: 'walk', duration: 4, dep: '9:05', arr: '9:09' },
            { type: 'public', duration: 0, cost: 210, line: '空港線', platform: '2', dep: '不明' },
            { type: 'rocket' },
        ] })
        const r = await readRouteShot(image, { currency: 'JPY' })
        expect(r).toHaveLength(2)
        expect(r[0]).toMatchObject({ type: 'walk', duration: 4, cost: 0, dep: '09:05', arr: '09:09' })
        expect(r[1]).toMatchObject({ line: '空港線', platform: '2', cost: 210, duration: undefined, dep: '' })
    })

    it('不是路線截圖就回空的', async () => {
        answer({ isRoute: false, segments: [{ type: 'walk' }] })
        expect(await readRouteShot(image, { currency: 'JPY' })).toEqual([])
        expect(cleanTime('25:00')).toBe('')
    })
})
