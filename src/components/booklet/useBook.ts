/** 口袋書要印的內容：從目前這趟整理出來，PocketBook 準備一次，每一頁共用 */
import { computed, type InjectionKey, type ComputedRef } from 'vue'
import { useTripStore } from '../../stores/trip'
import { useConversationStore } from '../../stores/conversations'
import { useTravelerLinks } from '../../composables/useTravelerLinks'
import { diet } from '../../services/diet'
import { bookPrefs } from '../../services/booklet'
import { bookPagesOf } from '../../services/bookPages'
import { pagesState } from '../../services/myPages'
import { homeOutfit } from '../../services/wardrobe'
import { LEGACY_PHRASE_LANG, resolveDestination } from '../../data/destinations'
import { heroScene } from '../../utils/heroScene'
import { cleanPages, bingoPool, boardOf, bookLang, BOOK_SAY, defaultPages, packDays, type InnerPage, type Say } from '../../utils/booklet'
import { dietLang, DIET_TEXT, foodsAt, plainTitle, taxiLine } from '../../utils/showCards'
import { kindOf } from '../../utils/placeKind'
import type { Outfit } from '../../utils/wardrobe'

export interface BookPerson { id: string; name: string; outfit: Outfit; bg: string; mine: boolean }

/** 旅伴的衣服：看不到旅伴的衣櫃，所以一人發一套不一樣的 */
const LOOKS: Outfit[] = [
    { hat: 'knit', neck: 'scarf' }, { hat: 'bucket', body: 'stripe', feet: 'sneaker' }, { hat: 'beret', face: 'round', neck: 'bow' }, { hat: 'cap', body: 'hoodie' },
    { hat: 'phones', body: 'plaid' }, { body: 'overalls', neck: 'bandana', feet: 'socks' }, { hat: 'bamboo', body: 'aloha', feet: 'slip' }, { hat: 'party', neck: 'scarf' },
]
const BACK_OF: Record<string, string> = { shrine: 'torii', oldtown: 'oldtown', castle: 'oldtown', sea: 'sea', aquarium: 'aquarium', mountain: 'mountain', onsen: 'onsen', garden: 'meadow', park: 'meadow', zoo: 'meadow', view: 'night', shop: 'city', museum: 'city', church: 'city' }

function useBook() {
    const store = useTripStore(), talk = useConversationStore(), { myTraveler } = useTravelerLinks()
    const dest = computed(() => resolveDestination(store.settings.destination))
    const events = computed(() => store.days.flatMap(d => (d.events || []).filter(Boolean)))
    const dayPages = computed(() => packDays(store.days))
    const list = computed(() => store.checklists.flatMap(c => c.items).filter(i => !i.checked).map(i => i.text))
    const dietFoods = computed(() => ({ allergy: foodsAt(diet.value, 'allergy'), avoid: foodsAt(diet.value, 'avoid') }))
    const made = computed(() => bookPagesOf(store.id))
    // 還沒讀好、正在同步時先不下定論，免得把書裡的頁拿掉
    const madeReady = computed(() => pagesState.loaded && pagesState.backup !== 'busy')
    const has = computed(() => ({ made: madeReady.value ? made.value.filter(p => p.cur).map(p => p.id as string) : undefined, diet: dietFoods.value.allergy.length + dietFoods.value.avoid.length > 0, list: list.value.length > 0 }))

    const backs = computed(() => {
        const found = events.value.filter(e => e.category === 'fun' || e.category === 'shop').map(e => BACK_OF[heroScene(e, undefined, 0)]).filter(Boolean)
        return [...new Set([...found, 'sky', 'city', 'meadow'])]
    })
    const people = computed<BookPerson[]>(() => {
        const all = store.travelerList, mineAt = Math.max(0, all.findIndex(t => t.id === myTraveler.value))
        return all.map((t, i) => ({ id: t.id, name: t.name, mine: i === mineAt, outfit: i === mineAt ? homeOutfit.value : LOOKS[(i > mineAt ? i - 1 : i) % LOOKS.length], bg: backs.value[i % backs.value.length] }))
    })

    /** 住的地方：給司機看，最多三間 */
    const stays = computed(() => {
        const seen = new Map<string, { name: string; addr: string }>()
        for (const e of events.value) {
            if (e.category !== 'stay') continue
            const name = e.local?.name || plainTitle(e.title), old = seen.get(name)
            if (!old?.addr) seen.set(name, { name, addr: e.local?.addr || e.location || '' })
        }
        return [...seen.values()].filter(s => !/^(退房|check.?out|寄放行李|拿行李)/i.test(s.name)).slice(0, 3)
    })
    const words = computed(() => BOOK_SAY[bookLang(dest.value.lang)])
    /** 會話裡加星號的排前面 */
    const food = computed<Say[]>(() => {
        const mine = talk.categories.find(c => c.id === 'favorites')?.phrases.filter(p => (p.lang || LEGACY_PHRASE_LANG) === dest.value.lang).map(p => ({ zh: p.chinese, local: p.japanese })) || []
        return [...mine, ...words.value.food].slice(0, 6)
    })
    const stamps = computed(() => {
        const names = events.value.filter(e => { const k = kindOf(e); return k === 'station' || k === 'castle' || k === 'shrine' || k === 'temple' || k === 'museum' || k === 'aquarium' || k === 'view' || k === 'port' }).map(e => plainTitle(e.title))
        return [...new Set(names)].slice(0, 4)
    })
    const pool = computed(() => bingoPool(store.days, dest.value.id))
    const seed = computed(() => `${store.id}:${bookPrefs(store.id).seed || 0}`)
    const saved = computed(() => cleanPages(bookPrefs(store.id).pages, dayPages.value.length, has.value))

    return computed(() => ({
        tripId: store.id, title: store.title || '我的旅程', days: store.days.length,
        range: [store.days[0]?.dateStr, store.days[store.days.length - 1]?.dateStr].filter(Boolean).map(s => s!.split(/\s/)[0]).filter((s, i, a) => a.indexOf(s) === i).join(' 到 '),
        dest: dest.value, dayPages: dayPages.value, dateNames: store.days.map(d => d.dateStr), people: people.value,
        list: list.value, diet: dietFoods.value, dietText: DIET_TEXT[dietLang(dest.value.lang)], dietLang: dietLang(dest.value.lang), has: has.value, made: made.value,
        stays: stays.value, taxi: taxiLine(dest.value.lang), words: words.value, food: food.value, stamps: stamps.value,
        pool: pool.value, seed: seed.value, board: boardOf(store.days), custom: !!saved.value,
        pages: (saved.value || defaultPages(dayPages.value.length)) as InnerPage[],
    }))
}
export type Book = ReturnType<typeof useBook>['value']
export const BOOK: InjectionKey<ComputedRef<Book>> = Symbol('book')
export { useBook }
