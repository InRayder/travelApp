// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Router } from 'vue-router'
import { appUpdate, checkOld, isOldPage, laterUpdate, startAppUpdate } from '../appUpdate'

const page = (id: string) => `<script type="module" crossorigin src="/assets/index-${id}.js"></script>`
const flush = () => new Promise(r => setTimeout(r, 0))
let served = ''

beforeEach(() => {
  appUpdate.ready = false
  appUpdate.hidden = false
  served = page('old')
  // 用 DOM 建，不會真的去載入
  document.head.innerHTML = page('old')
  const sw = Object.assign(new EventTarget(), { controller: {}, getRegistration: async () => undefined })
  Object.defineProperty(navigator, 'serviceWorker', { value: sw, configurable: true })
  vi.stubGlobal('fetch', vi.fn(async () => new Response(served)))
})

describe('App 更新提示', () => {
  it('主程式不一樣才算舊；看不懂的回應不算', () => {
    expect(isOldPage(page('new'), '/assets/index-old.js')).toBe(true)
    expect(isOldPage(page('old'), '/assets/index-old.js')).toBe(false)
    expect(isOldPage('<h1>登入 Wi-Fi</h1>', '/assets/index-old.js')).toBe(false)
    expect(isOldPage(page('new'), null)).toBe(false)
  })

  it('沒有 service worker 在管、或沒網路，都不提示', async () => {
    served = page('new')
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    expect(await checkOld()).toBe(false)
    Object.assign(navigator.serviceWorker, { controller: null })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(served)))
    expect(await checkOld()).toBe(false)
  })

  it('換上新版就提示；按晚點再說會收起來，切回 App 再出現', async () => {
    startAppUpdate({ onError: () => () => {} } as unknown as Router)
    navigator.serviceWorker.dispatchEvent(new Event('controllerchange'))
    await flush()
    expect(appUpdate.ready).toBe(false) // 第一次安裝：畫面本來就是新的

    served = page('new')
    navigator.serviceWorker.dispatchEvent(new Event('controllerchange'))
    await flush()
    expect(appUpdate.ready).toBe(true)
    laterUpdate()
    document.dispatchEvent(new Event('visibilitychange'))
    expect(appUpdate.hidden).toBe(false)
  })

  it('頁面打不開：換了新版才重新載入要去的那一頁', async () => {
    let fail: (e: unknown, to: { fullPath: string }) => void = () => {}
    const open = vi.fn()
    startAppUpdate({ onError: (f: typeof fail) => { fail = f; return () => {} } } as unknown as Router, open)
    fail(new Error('x'), { fullPath: '/recap?d=1' })
    await flush()
    expect(open).not.toHaveBeenCalled()
    served = page('new')
    fail(new Error('x'), { fullPath: '/recap?d=1' })
    await flush()
    expect(open).toHaveBeenCalledWith('/recap?d=1')
  })
})
