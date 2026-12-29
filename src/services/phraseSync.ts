/**
 * 自己加的會話句、收藏、翻好的常用句：登入後跟著帳號走，換手機也在。只有自己看得到。
 * 放在「我的頁面」那一箱（docBox 'pages'），一句一份，兩台裝置各加各的會合在一起：
 * - c_p.<id>：一句自己加的   - c_f.<id>：收藏了哪一句   - c_l.<語言>：內建句子的翻譯
 * stores/conversations.ts 照樣是畫面用的那一份（也存在 localStorage），這裡只負責兩邊對齊。
 */
import { watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useConversationStore, type ConversationPhrase } from '../stores/conversations'
import { pagesBox } from './myPages'

/** 這台裝置原本只存在本機的句子搬過了 */
export const MOVED_KEY = 'easy_trip_phrases_moved_v1'
const MINE = /^c_[pfl]\./
type Docs = Map<string, string>

const same = (a: Docs, b: Docs) => a.size === b.size && [...a].every(([k, v]) => b.get(k) === v)

/** App.vue 呼叫一次，要在 startPages 之後 */
export function startPhraseSync() {
    const talk = useConversationStore(), auth = useAuthStore(), box = pagesBox.state
    /** 上次對齊時的樣子：跟它不一樣的，就是這台剛改的 */
    let base: Docs | null = null
    /** 正在存的時候先不看箱子，不然剛改的會被舊的蓋回去 */
    let saving = 0, broken = false

    const read = (): Docs => new Map([
        ...talk.customPhrases.map(({ id, chinese, japanese, romaji, lang, at }): [string, string] => [`c_p.${id}`, JSON.stringify({ chinese, japanese, romaji, lang, at })]),
        ...talk.favoriteIds.map((id): [string, string] => [`c_f.${id}`, '1']),
        ...Object.entries(talk.translatedDefaults).map(([lang, map]): [string, string] => [`c_l.${lang}`, JSON.stringify(map)]),
    ])
    const inBox = (): Docs => new Map([...box.docs].filter(([id, body]) => MINE.test(id) && body))

    function show(docs: Docs) {
        const phrases: ConversationPhrase[] = [], favorites: string[] = [], langs: Record<string, Record<string, string>> = {}
        for (const [key, body] of docs) {
            const id = key.slice(4)
            try {
                if (key[2] === 'f') favorites.push(id)
                else if (key[2] === 'l') langs[id] = JSON.parse(body)
                else phrases.push({ ...JSON.parse(body), id })
            } catch { /* 壞掉的那一句就不顯示 */ }
        }
        talk.customPhrases = phrases.sort((a, b) => (a.at || 0) - (b.at || 0) || a.id.localeCompare(b.id))
        talk.favoriteIds = favorites
        talk.translatedDefaults = langs
        base = read()
    }

    async function save(changes: Record<string, string | null>) {
        saving++
        try {
            await pagesBox.set(changes)
            localStorage.setItem(MOVED_KEY, '1')
        } catch (e) {
            // 箱子存不了：這次先只留在 localStorage，下次打開再搬一次
            console.warn('[會話] 沒有存到箱子裡，先留在這台裝置', e)
            broken = true
            localStorage.removeItem(MOVED_KEY)
        } finally { saving-- }
        pull()
    }
    /** 這台改的存進箱子 */
    function push() {
        if (!base || broken) return
        const now = read(), old = base, changes: Record<string, string | null> = {}
        for (const [id, body] of now) if (old.get(id) !== body) changes[id] = body
        for (const id of old.keys()) if (!now.has(id)) changes[id] = null
        if (!Object.keys(changes).length) return
        base = now
        void save(changes)
    }
    /** 箱子裡的（別台裝置改的、換了帳號）拿出來 */
    function pull() {
        if (!auth.ready || !box.loaded || box.error || broken || box.who !== (auth.user?.uid || '')) return
        push()
        if (saving) return
        const docs = inBox()
        if (!base && !localStorage.getItem(MOVED_KEY)) {
            // 第一次：以前只存在這台的，跟帳號裡已經有的合在一起
            talk.customPhrases.forEach((p, i) => { p.at ??= i })
            base = new Map(docs)
            const mine = read()
            for (const [id, body] of docs) if (!mine.has(id)) mine.set(id, body)
            const add = [...mine].filter(([id]) => !docs.has(id))
            show(mine)
            if (add.length) void save(Object.fromEntries(add))
            else localStorage.setItem(MOVED_KEY, '1')
            return
        }
        if (!base || !same(docs, read())) show(docs)
    }
    watch(() => [talk.customPhrases, talk.favoriteIds, talk.translatedDefaults], push, { deep: true })
    watch(() => [box.docs, box.loaded, box.who, auth.ready, auth.user?.uid], pull, { immediate: true })
}
