import { afterEach, expect, it, vi } from 'vitest'
import { takeShareInbox } from '../shareInbox'

afterEach(() => vi.unstubAllGlobals())

/** share-sw.js 暫存下來的樣子 */
function inbox(name: string, type: string) {
    const store = new Map<string, { json?: () => Promise<unknown>; blob?: () => Promise<Blob> }>([
        ['/share-inbox/file-0', { blob: async () => new Blob(['x'], { type }) }],
        ['/share-inbox/meta', { json: async () => ({ title: 't', files: [{ key: '/share-inbox/file-0', type, name }] }) }],
    ])
    vi.stubGlobal('caches', { open: async () => ({ match: async (k: string) => store.get(k), keys: async () => [...store.keys()], delete: async (k: string) => store.delete(k) }) })
    return store
}

it.each([['機票.pdf', 'application/pdf'], ['a.ics', 'text/calendar'], ['b.ics', 'application/octet-stream']])('分享 %s 進來是檔案，拿完就清掉', async (name, type) => {
    const store = inbox(name, type)
    const c = await takeShareInbox()
    expect([c?.file?.name, c?.image]).toEqual([name, ''])
    expect(store.size).toBe(0)
})

it('分享圖片進來照舊', async () => {
    inbox('a.jpg', 'image/jpeg')
    const c = await takeShareInbox()
    expect(c?.file).toBeUndefined()
    expect(c?.image).toMatch(/^data:image\/jpeg/)
})
