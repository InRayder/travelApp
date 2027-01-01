// @vitest-environment jsdom
import { existsSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import RecommendView from '../RecommendView.vue'
import { SHARE_FILMS, SHARE_POINTS, rankFilms } from '../../data/shareFilms'
import { INTRO_SECONDS, allHelpFeatures } from '../../data/helpContent'
import { TOTAL } from '../../components/intro/films'
import { SHARE } from '../../../scripts/share-films/scenes'

const share = vi.fn()
const make = () => mount(RecommendView, { global: { stubs: { FontAwesomeIcon: true } } })
const t = (x: string) => `[data-test="${x}"]`

beforeEach(() => {
  setActivePinia(createPinia())
  share.mockReset().mockResolvedValue(undefined)
  Object.assign(navigator, { share, canShare: () => true })
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => new Blob(['x']) })))
})
afterEach(() => { vi.unstubAllGlobals(); Reflect.deleteProperty(navigator, 'share'); Reflect.deleteProperty(navigator, 'canShare') })

describe('推薦給朋友', () => {
  it('沒勾先推薦通用的；勾到越多的排越前面，一樣多照原本順序', () => {
    const order = (...p: string[]) => rankFilms(p).map(r => `${r.film.id}${r.hits}`)
    expect(order()).toEqual(['trip0', 'play0', 'memory0'])
    expect(order('year')).toEqual(['memory1', 'trip0', 'play0'])
    expect(order('year', 'bored', 'solo')).toEqual(['play2', 'memory1', 'trip0'])
    expect(order('money', 'photo')).toEqual(['trip1', 'memory1', 'play0'])
    for (const f of SHARE_FILMS) expect(SHARE_POINTS.some(p => p.film === f.id), f.id).toBe(true)
  })

  it('影片檔和封面都在，秒數跟場景、說明寫的一樣', () => {
    for (const f of SHARE_FILMS) for (const s of ['portrait', 'landscape']) for (const ext of ['mp4', 'jpg']) expect(existsSync(`public/share-film/${f.id}-${s}.${ext}`), `${f.id}-${s}.${ext}`).toBe(true)
    for (const id of ['play', 'memory']) expect(SHARE[id].reduce((n, s) => n + s.d, 0)).toBe(SHARE_FILMS.find(f => f.id === id)!.seconds)
    const help = allHelpFeatures().find(f => f.id === 'share-film')!.what
    for (const f of SHARE_FILMS) expect(help).toContain(`「${f.title}」（${f.seconds} 秒）`)
    expect(INTRO_SECONDS).toBe(TOTAL)
  })

  it('每支影片的幕，配樂也照一樣的順序', () => {
    const py = readFileSync('scripts/share-films/music.py', 'utf8')
    for (const id of ['play', 'memory']) expect(py).toContain(`'${SHARE[id].map(s => s.id.replace(/^end-.*/, 'end')).join(' ')}'`)
  })

  it('勾了換推薦，自己點的優先；再勾又照推薦的走', async () => {
    const w = make()
    const now = () => w.get(t('film-video')).attributes('src')
    expect(now()).toBe('/share-film/trip-portrait.mp4')
    await w.get(t('point-year')).setValue(true)
    expect(now()).toBe('/share-film/memory-portrait.mp4')
    await w.get(t('film-play')).trigger('click')
    await w.get(t('side-landscape')).trigger('click')
    expect(now()).toBe('/share-film/play-landscape.mp4')
    await w.get(t('point-photo')).setValue(true)
    expect(now()).toBe('/share-film/memory-landscape.mp4')
    expect(w.get(t('hits-memory')).text()).toContain('2 件')
  })

  it('分享：下載好就傳；視窗被擋，再按一次直接傳，不用重抓', async () => {
    share.mockRejectedValueOnce(Object.assign(new Error(), { name: 'NotAllowedError' }))
    const w = make()
    await w.get(t('film-share')).trigger('click')
    await flushPromises()
    expect(w.get(t('film-note')).text()).toContain('再按一次')
    await w.get(t('film-share')).trigger('click')
    await flushPromises()
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(share).toHaveBeenCalledTimes(2)
    expect(share.mock.calls[1][0].files[0]).toMatchObject({ type: 'video/mp4', name: '阿琵出發_跟朋友出國的7個雷.mp4' })
    expect(w.find(t('film-note')).exists()).toBe(false)
  })

  it('下載不到就說一聲，不會打開分享', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 })))
    const w = make()
    await w.get(t('film-share')).trigger('click')
    await flushPromises()
    expect(w.get(t('film-note')).text()).toContain('下載不到')
    expect(share).not.toHaveBeenCalled()
  })
})
