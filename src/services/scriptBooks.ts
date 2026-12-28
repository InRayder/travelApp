/**
 * 請 Claude 寫的劇本殺。只有自己看得到，跟「我的頁面」放同一箱（docBox 'pages'），編號用 s_ 開頭。
 * 一份文件就是一本：{ at, source, book }。發本子的時候整本放進那一天，旅伴不用另外拿。伺服器端見 api/_lib/scriptDrafts.js
 */
import { computed } from 'vue'
import { bookProblems, canPlay, cleanBook, SCRIPT_BOOK_ID, SCRIPT_LIMITS, type BookWant, type ScriptBook } from '../../shared/scriptBook'
import type { Script } from '../data/secretScripts'
import { madeScript } from '../utils/secretScript'
import { pagesBox } from './myPages'

/** own 整本的 JSON，發本子時原封不動放進那一天 */
export interface MyScript { id: string; at: string; source: 'claude' | 'paste'; own: string; script: Script }

// 檢查和算難度要一點時間，內容沒變就不用重讀
const read = new Map<string, { body: string; it: MyScript | null }>()
function readOne(id: string, body: string): MyScript | null {
    const old = read.get(id)
    if (old?.body === body) return old.it
    let it: MyScript | null = null
    try {
        const d = JSON.parse(body), own = JSON.stringify(d.book), script = madeScript(own)
        if (script) it = { id, at: String(d.at || ''), source: d.source === 'paste' ? 'paste' : 'claude', own, script }
    } catch { /* 壞掉的就不顯示 */ }
    read.set(id, { body, it })
    return it
}
/** 新的在前 */
export const myScripts = computed(() => [...pagesBox.state.docs].flatMap(([id, body]) => (SCRIPT_BOOK_ID.test(id) && body ? readOne(id, body) || [] : []))
    .sort((a, b) => b.at.localeCompare(a.at)))

/** 貼上的。要先用 bookProblems 看過，這裡再擋一次 */
export async function addScript(raw: ScriptBook, want: BookWant = {}): Promise<string> {
    const [problem] = bookProblems(raw, want)
    if (problem || !canPlay(raw)) throw new Error(problem || '這一本還不能玩')
    const book = cleanBook(raw), same = myScripts.value.find(x => x.own === JSON.stringify(book))
    if (same) return same.id
    if (myScripts.value.length >= SCRIPT_LIMITS.books) throw new Error(`最多存 ${SCRIPT_LIMITS.books} 本，先刪掉玩過的`)
    const id = `s_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6).padEnd(4, '0')}`
    await pagesBox.set({ [id]: JSON.stringify({ at: new Date().toISOString(), source: 'paste', book }) })
    return id
}
export const removeScript = (id: string) => pagesBox.set({ [id]: null })

/** Claude 放進來、這台裝置還沒提醒過的；問過就算提醒了 */
const TOLD_KEY = 'easy_trip_scripts_told_v1'
export function newScripts(): MyScript[] {
    let told: string[] = []
    try { told = JSON.parse(localStorage.getItem(TOLD_KEY) || '[]') } catch { /* 壞了就再提醒一次 */ }
    const now = myScripts.value.filter(x => x.source === 'claude')
    try { localStorage.setItem(TOLD_KEY, JSON.stringify(now.map(x => x.id))) } catch { /* 存不下就下次再提醒 */ }
    return now.filter(x => !told.includes(x.id))
}
