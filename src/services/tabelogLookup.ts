/**
 * 把日本餐廳的 Tabelog 搜尋連結換成真正的店家頁（/api/tabelog 幫忙去 Tabelog 搜一次）。
 * 要登入才能用；沒登入、查不到、對不上店名或本機開發沒有 /api 時，保留原本的搜尋連結。
 */
import { getFirebase, isCloudConfigured } from './firebase'
import type { Event } from '../stores/types'
import { isTabelogUrl, searchNameOf } from '../utils/foodLink'

export interface TabelogHit {
    url: string
    name: string
    area: string
}

const SHOP_URL = /^https:\/\/tabelog\.com\/[a-z]+\/A\d{4}\/A\d{6}\/\d{8}\/$/

/** 搜尋連結（不是店家頁）：這種才需要換 */
export function isTabelogSearch(link?: string): boolean {
    return isTabelogUrl(link) && /\/rstLst\//.test(link || '')
}

/** 搜尋用的店名：從搜尋連結取回，沒有就從標題推 */
export function queryOf(ev: Pick<Event, 'title' | 'link'>): string {
    try {
        const u = new URL(ev.link || '')
        const q = u.searchParams.get('sw') || u.searchParams.get('sk')
        if (q) return q
    } catch { /* 不是網址 */ }
    return searchNameOf(ev.title || '')
}

/** 店名比對用：去掉空白、分店名常見的「店」 */
const core = (s: string) => s.replace(/[\s　・･\-－]/g, '').toLowerCase()

/**
 * 從搜尋結果挑一家：店名要對得上（搜尋字的主要部分出現在店名裡），
 * 再優先挑地區提示（行程的地點、城市）對得上的；都對不上就不換，避免連到別家。
 */
export function pickHit(query: string, hits: TabelogHit[], hints: string[] = []): TabelogHit | null {
    const q = core(query)
    const head = core(query.split(/[\s　]/)[0] || query)
    const valid = hits.filter(h => SHOP_URL.test(h.url))
    const exact = valid.filter(h => core(h.name) === q)
    if (exact.length === 1) return exact[0]
    const named = (exact.length ? exact : valid.filter(h => core(h.name).includes(q) || q.includes(core(h.name)) || (head.length >= 2 && core(h.name).includes(head))))
    if (!named.length) return null
    const hs = hints.map(h => h.trim()).filter(h => h.length >= 2)
    const local = named.find(h => hs.some(x => h.area.includes(x) || h.name.includes(x)))
    if (local) return local
    // 同名連鎖店有好幾家又沒有地區線索：不猜
    return named.length === 1 || core(named[0].name) === q ? named[0] : null
}

export async function searchTabelog(q: string, signal?: AbortSignal): Promise<TabelogHit[]> {
    if (!q || !isCloudConfigured) return []
    try {
        const { auth } = await getFirebase()
        const user = auth.currentUser
        if (!user) return []
        const token = await user.getIdToken()
        const res = await fetch(`/api/tabelog?q=${encodeURIComponent(q)}`, { headers: { Authorization: `Bearer ${token}` }, signal })
        if (!res.ok) return []
        const j = await res.json()
        return Array.isArray(j?.results) ? j.results.map((r: any) => ({ url: String(r?.url || ''), name: String(r?.name || ''), area: String(r?.area || '') })) : []
    } catch {
        return []
    }
}

/** 查一家：找到對得上的店家頁就回傳網址，不然回傳 null */
export async function findTabelogShop(query: string, hints: string[] = [], signal?: AbortSignal): Promise<string | null> {
    const hits = await searchTabelog(query, signal)
    return pickHit(query, hits, hints)?.url || null
}

/**
 * 把一批行程裡日本餐廳的搜尋連結換成店家頁（直接改 events），同時最多查 3 家，整批最多等 8 秒。
 * 查不到的保留搜尋連結。回傳換了幾家。
 */
export async function upgradeTabelogLinks(events: Event[], hints: string[] = [], signal?: AbortSignal): Promise<number> {
    const todo = events.filter(e => e.category === 'food' && isTabelogSearch(e.link))
    if (!todo.length || !isCloudConfigured) return 0
    let done = 0
    let stop = false
    const deadline = new Promise<void>(r => setTimeout(r, 8000))
    const queue = [...todo]
    const worker = async () => {
        for (let ev = queue.shift(); ev && !stop; ev = queue.shift()) {
            const url = await findTabelogShop(queryOf(ev), [ev.location || '', ...hints], signal)
            // 超過時間才回來的不改：行程可能已經交出去了
            if (url && !stop) { ev.link = url; done++ }
        }
    }
    await Promise.race([Promise.all([worker(), worker(), worker()]), deadline])
    stop = true
    return done
}
