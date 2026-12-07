import { describe, it, expect, vi, afterEach } from 'vitest'

afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.resetModules()
})

describe('登入網域', () => {
    it('列在 VITE_FIREBASE_AUTH_SELF_HOSTS 的網址改走自己的網域，其他網址用原本的 authDomain', async () => {
        vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'demo.firebaseapp.com')
        vi.stubEnv('VITE_FIREBASE_AUTH_SELF_HOSTS', 'trip.example.com, other.example.com')
        const { resolveAuthDomain } = await import('../firebase')
        expect(resolveAuthDomain('trip.example.com')).toBe('trip.example.com')
        expect(resolveAuthDomain('Other.Example.com')).toBe('Other.Example.com')
        expect(resolveAuthDomain('preview-123.vercel.app')).toBe('demo.firebaseapp.com')
    })
})

describe('api/firebase-auth 代理', () => {
    const makeRes = () => {
        const res: any = { headers: {} as Record<string, string>, statusCode: 0, body: undefined as any }
        res.status = (c: number) => { res.statusCode = c; return res }
        res.setHeader = (k: string, v: string) => { res.headers[k] = v }
        res.send = (b: any) => { res.body = b; return res }
        res.end = () => res
        return res
    }

    it('把 /__/auth/handler 轉給 Firebase 登入網域並帶上查詢參數', async () => {
        vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'demo.firebaseapp.com')
        const fetchMock = vi.fn(async () => new Response('<html>ok</html>', { status: 200, headers: { 'content-type': 'text/html' } }))
        vi.stubGlobal('fetch', fetchMock)
        // @ts-expect-error 純 JS 的 Vercel 函式
        const { default: handler } = await import('../../../api/firebase-auth.js')
        const res = makeRes()
        await handler({ method: 'GET', url: '/api/firebase-auth?path=handler&apiKey=k&mode=signIn', query: { path: 'handler' }, headers: {} }, res)
        expect(fetchMock).toHaveBeenCalledWith('https://demo.firebaseapp.com/__/auth/handler?apiKey=k&mode=signIn', expect.anything())
        expect(res.statusCode).toBe(200)
        expect(res.headers['content-type']).toBe('text/html')
        expect(String(res.body)).toContain('ok')
    })

    it('拒絕奇怪的路徑與非 Firebase 的目標網域', async () => {
        vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'demo.firebaseapp.com')
        vi.stubGlobal('fetch', vi.fn())
        // @ts-expect-error 純 JS 的 Vercel 函式
        const { default: handler } = await import('../../../api/firebase-auth.js')
        const res = makeRes()
        await handler({ method: 'GET', url: '/api/firebase-auth?path=../x', query: { path: '../x' }, headers: {} }, res)
        expect(res.statusCode).toBe(400)

        vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'evil.example.com')
        const res2 = makeRes()
        await handler({ method: 'GET', url: '/api/firebase-auth?path=handler', query: { path: 'handler' }, headers: {} }, res2)
        expect(res2.statusCode).toBe(500)
    })
})
