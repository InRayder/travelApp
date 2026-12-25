/**
 * 五步規劃的狀態與操作：畫面共用一份，隨時存成這台裝置的草稿。
 * 自己動過的地方（換天、順序、停留、備案）都能復原；往前改日期或挑選，後面排好的不會清掉。
 */
import { computed, inject, onScopeDispose, provide, reactive, ref, watch, type InjectionKey } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { findSpotCity, SPOT_CITIES, type SpotCity } from '../../data/spots'
import { CITIES } from '../../data/cities'
import { findPreset } from '../../data/destinations'
import { useLayoutMode } from '../../composables/useLayoutMode'
import { passportEntries } from '../../services/passport'
import { distanceKm } from '../../services/tripCheck'
import type { FillItem } from '../../services/planFill'
import type { PolishResult } from '../../services/planPolish'
import { clearWizardDraft, loadWizardDraft, saveWizardDraft } from '../../services/wizardDraft'
import { carryOverWishes, normName, sameName } from '../../utils/experience'
import type { ListItem, ListKind, ParsedList } from '../../utils/listPaste'
import type { OrderDraft } from '../../utils/orders'
import { mergeOrders, tripFromOrders } from '../../utils/planOrders'
import type { PlanNotes } from '../../utils/planTrip'
import { guessFood } from '../../utils/foodKind'
import { mealsOf } from '../../utils/planTrip'
import { areaFor, computePlan, dayText, MAX_PLAN_DAYS, scorePlan, type Pace, type PlanStop, type Point, type Want } from '../../utils/stepPlan'
import { parseTime } from '../../utils/time'
import { dayIsoDate, localIsoDate } from '../../utils/today'

export const PLAN_DRAFT_KEY = 'easytrip_plan_draft_v1'
export const STEPS = [
    { id: 'dates', name: '日期', title: '什麼時候去' },
    { id: 'pick', name: '挑選', title: '想去哪些地方' },
    { id: 'days', name: '分天', title: '每天去哪一帶' },
    { id: 'times', name: '時間', title: '看一下時間' },
    { id: 'check', name: '檢查', title: '快好了' },
] as const
export type StepId = (typeof STEPS)[number]['id']
export type ScreenId = 'start' | StepId | 'list' | 'import' | 'search' | 'done'
const SCREENS: ScreenId[] = ['start', 'dates', 'pick', 'days', 'times', 'check', 'list', 'import', 'search', 'done']

/** 一天一個顏色，清單和地圖用同一套 */
const DAY_COLORS = ['#2F6E9E', '#B4482F', '#4F6B3A', '#7A4FA3', '#8A5F0A', '#22706C']
export const dayColor = (i: number) => DAY_COLORS[i % DAY_COLORS.length]

export interface AddedStop extends PlanStop { /** 哪一趟城市的（換城市時先藏起來） */ city: string; /** 上次沒去成 */ wish?: boolean }
type Over = Partial<Pick<PlanStop, 'at' | 'cost' | 'category' | 'note' | 'mapUrl'>>
export interface PlanDraft {
    begun: boolean
    cityId: string
    other: { country: string; name: string; lat?: number; lng?: number }
    startDate: string
    days: number
    arr: number | null
    dep: number | null
    hotel: { name: string; lat?: number; lng?: number }
    pace: Pace
    picks: Record<string, Want>
    moved: Record<string, number>
    stay: Record<string, number>
    order: Record<number, string[]>
    extra: AddedStop[]
    over: Record<string, Over>
    /** 採用的 AI 補充 */
    notes: PlanNotes
    /** AI 補好、還沒決定要不要的 */
    ai: PolishResult | null
    /** AI 推薦、還沒決定要不要加的站 */
    fill: FillItem[] | null
    listText: string
    /** 清單裡自己改過的類型、搜尋到的位置，用名字對 */
    listKinds: Record<string, ListKind>
    listPlaces: Record<string, Point>
    /** 匯入的訂單，建立行程時放進去 */
    orders: OrderDraft[]
}

const nextMonth = () => dayIsoDate(localIsoDate(new Date()), 30)
export const emptyDraft = (): PlanDraft => ({
    begun: false, cityId: 'fukuoka', other: { country: 'jp', name: '' }, startDate: nextMonth(), days: 4, arr: null, dep: null, hotel: { name: '' },
    pace: 1, picks: {}, moved: {}, stay: {}, order: {}, extra: [], over: {}, notes: { food: {}, points: {}, tips: {} }, ai: null, fill: null,
    listText: '', listKinds: {}, listPlaces: {}, orders: [],
})
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const UNDO_KEYS = ['picks', 'moved', 'stay', 'order', 'pace', 'extra', 'over'] as const

/** 這些字開頭或結尾的不是一間店，算不上一餐 */
const SNACK = /(咖啡|甜點|鬆餅|蛋糕|市場|商店街|珈琲|喫茶|\bcafe\b|\bcoffee\b|\bbakery\b)/i

/** 匯入的一個地方 */
export interface NewPlace extends Partial<Point> { name: string; kind: PlanStop['category']; note?: string; mapUrl?: string }

export type SearchFor = { kind: 'stop' } | { kind: 'hotel' } | { kind: 'city' } | { kind: 'list'; name: string }

export function createPlanFlow() {
    const route = useRoute(), router = useRouter()
    const layout = useLayoutMode()
    const saved = ref(loadWizardDraft<PlanDraft>(Date.now(), PLAN_DRAFT_KEY))
    const d = reactive<PlanDraft>({ ...emptyDraft(), ...(saved.value ? clone(saved.value.data) : {}) })

    // ---- 換頁：放在網址上，手機的返回鍵會回上一步 ----
    const screen = computed<ScreenId>(() => {
        const s = String(route.query.step || 'start') as ScreenId
        if (!SCREENS.includes(s)) return 'start'
        return s === 'start' || s === 'done' || d.begun ? s : 'start'
    })
    const stepIndex = computed(() => STEPS.findIndex(s => s.id === screen.value))
    const searchFor = ref<SearchFor>({ kind: 'stop' })
    const toast = ref<{ text: string; undo: boolean } | null>(null)
    let snap: string | null = null, toastTimer: ReturnType<typeof setTimeout> | undefined
    const closeToast = () => { clearTimeout(toastTimer); toast.value = null }
    const go = (s: ScreenId, replace = false) => {
        closeToast()
        const to = { path: '/plan', query: s === 'start' ? {} : { step: s } }
        return replace ? router.replace(to) : router.push(to)
    }
    const back = () => {
        if (screen.value === 'search') return router.back()
        if (screen.value === 'import' && importFromPick.value) return go('pick')
        if (stepIndex.value > 0) return go(STEPS[stepIndex.value - 1].id)
        if (screen.value === 'start') return router.push('/')
        return go('start')
    }
    /** 從「挑選」進去匯入的，加完要回到「挑選」 */
    const importFromPick = ref(false)
    const openImport = () => { importFromPick.value = true; return go('import') }
    const search = (f: SearchFor) => { searchFor.value = f; return go('search') }

    const say = (text: string, undo = false) => {
        toast.value = { text, undo }
        clearTimeout(toastTimer)
        toastTimer = setTimeout(closeToast, undo ? 9000 : 5000)
    }
    const act = (text: string, fn: () => void) => {
        snap = JSON.stringify(Object.fromEntries(UNDO_KEYS.map(k => [k, d[k]])))
        fn()
        say(text, true)
    }
    const undo = () => {
        if (!snap) return
        Object.assign(d, JSON.parse(snap))
        snap = null
        closeToast()
    }

    // ---- 去哪裡 ----
    const city = computed<SpotCity | undefined>(() => SPOT_CITIES.find(c => c.id === d.cityId))
    const cityName = computed(() => city.value?.name || d.other.name.trim() || '這趟')
    const cityKey = computed(() => city.value?.id || `${d.other.country}:${d.other.name.trim()}`)
    // 先加了地方才填城市：填好後把那些地方一起帶過去
    watch(cityKey, (now, was) => {
        if (was.endsWith(':')) d.extra.forEach(x => { if (x.city === was) { x.city = now; x.area = areaFor(x, city.value) } })
    }, { flush: 'sync' })
    const country = computed(() => (city.value ? 'jp' : d.other.country))
    const preset = computed(() => findPreset(country.value))
    const center = computed<Point | null>(() => {
        if (city.value) return { lat: city.value.lat, lng: city.value.lng }
        if (Number.isFinite(d.other.lat)) return { lat: d.other.lat!, lng: d.other.lng! }
        const c = CITIES.find(x => x[1] === d.other.country && x[0] === d.other.name.trim())
        return c ? { lat: c[2], lng: c[3] } : null
    })
    const home = computed<Point | null>(() => (Number.isFinite(d.hotel.lat) ? { lat: d.hotel.lat!, lng: d.hotel.lng! } : center.value))
    const homeName = computed(() => (Number.isFinite(d.hotel.lat) && d.hotel.name) || city.value?.base || `${cityName.value}市中心`)
    /** 換成別的城市；名字剛好是有熱門景點的那幾個就直接用 */
    const setOther = (name: string, countryId = d.other.country, p?: Point) => {
        const known = countryId === 'jp' ? findSpotCity(name) : undefined
        d.other = { country: countryId, name, ...(p || {}) }
        d.cityId = known ? known.id : 'other'
    }

    // ---- 可以挑的站 ----
    const wishes = computed<AddedStop[]>(() => carryOverWishes(passportEntries.value, { country: country.value, countryName: preset.value?.country })
        // 同一個國家但離這趟太遠的不列
        .filter(w => w.lat == null || !center.value || (distanceKm(center.value, w) ?? 0) < 120).map(w => ({
        id: `w-${w.key}`, name: w.name, ...(w.lat != null && w.lng != null ? { lat: w.lat, lng: w.lng } : {}), area: areaFor(w, city.value),
        min: 60, category: 'fun', city: cityKey.value, wish: true,
    })))
    const builtin = computed<PlanStop[]>(() => (city.value?.spots || []).map(({ open, close, ...s }) => ({
        ...s, ...(open !== undefined ? { open: open * 60 } : {}), ...(close !== undefined ? { close: close * 60 } : {}),
    })))
    const added = computed(() => d.extra.filter(x => x.city === cityKey.value))
    const all = computed<PlanStop[]>(() => [...builtin.value, ...added.value].map(x => ({ ...x, ...d.over[x.id] })))
    /** 上次沒去成的：熱門景點裡有的就用熱門景點那筆 */
    const wishIds = computed(() => new Set(wishes.value.flatMap(w => builtin.value.filter(b => sameName(b.name, w.name)).map(b => b.id).concat(w.id))))
    const wishOnly = computed(() => wishes.value.filter(w => !builtin.value.some(b => sameName(b.name, w.name)) && !added.value.some(a => a.id === w.id)))
    const areaName = (id: string) => {
        const known = city.value?.areas.find(a => a.id === id)?.name
        if (known || !id) return known || '還沒有位置'
        const first = all.value.find(x => x.area === id)
        return first ? `${first.name}附近` : '自己加的'
    }

    const input = computed(() => ({
        startDate: d.startDate, days: d.days, arr: d.arr, dep: d.dep, home: home.value, pace: d.pace,
        picks: d.picks, moved: d.moved, stay: d.stay, order: d.order,
    }))
    const plan = computed(() => computePlan(all.value, input.value))
    const meals = computed(() => mealsOf(plan.value, homeName.value))
    const placed = computed(() => plan.value.plan.flat())
    const score = computed(() => {
        const has = (r: Record<string, unknown>) => placed.value.some(id => r[id])
        return scorePlan(plan.value, {
            arr: d.arr !== null, dep: d.dep !== null, hotel: !!d.hotel.name.trim(),
            food: meals.value.length > 0 && meals.value.every(m => d.notes.food[m.key]), points: has(d.notes.points), tips: has(d.notes.tips),
        })
    })
    /** 沒有空白天、沒有來不及的站，就可以出發 */
    const ready = computed(() => plan.value.P.length > 0 && !plan.value.bad && !plan.value.loose.length && plan.value.filled.length === plan.value.usable.length)
    const date = (i: number) => dayText(d.startDate, i)
    const day = ref(0)
    const curDay = computed(() => Math.min(day.value, d.days - 1))
    /** 第 4 步點開的那一站，地圖上的阿琵也站在這裡 */
    const openStop = ref<string | null>(null)
    watch([curDay, screen], () => { openStop.value = null })

    // ---- 操作 ----
    const unplace = (id: string) => { delete d.moved[id]; for (const k in d.order) d.order[k] = d.order[k].filter(x => x !== id) }
    const setWant = (id: string, w: Want | 0) => {
        if (w) {
            const wish = wishOnly.value.find(x => x.id === id)
            if (wish) d.extra.push(clone(wish))
            d.picks[id] = w
        } else {
            delete d.picks[id]
            unplace(id)
        }
    }
    const cyclePick = (id: string) => setWant(id, (((d.picks[id] || 0) + 1) % 3) as Want | 0)
    const setPace = (p: Pace, name: string) => {
        if (p !== d.pace) act(`改成${name}${Object.keys(d.moved).length ? '，你換過的不動' : ''}`, () => { d.pace = p })
    }
    const nameOf = (id: string) => plan.value.stop(id).name
    const move = (id: string, to: number) => {
        const p = plan.value
        if (to >= 0 && p.plan[to].includes(id)) return
        if (to >= 0 && p.shut(id, to)) return say(`${nameOf(id)} ${date(to)} 公休，沒有換過去`)
        act(to < 0 ? `${nameOf(id)}放到備案` : `${nameOf(id)}換到 ${date(to)}`, () => {
            const m = p.pinned()
            unplace(id)
            d.moved = { ...m, [id]: to }
        })
    }
    const swapDays = (a: number, b: number) => act(`${date(a)} 和 ${date(b)} 對調了`, () => {
        const m = plan.value.pinned(), o = { ...d.order }
        for (const id in m) m[id] = m[id] === a ? b : m[id] === b ? a : m[id]
        d.order = { ...o, [a]: o[b] || [], [b]: o[a] || [] }
        d.moved = m
    })
    /** 自己換過的也重新自動分；備案的也再試一次 */
    const redo = () => act('重新分好了', () => { d.moved = {}; d.order = {} })
    const shift = (i: number, id: string, by: number) => {
        const a = [...plan.value.seq(i)], k = a.indexOf(id), j = k + by
        if (j < 0 || j >= a.length) return
        act('換好順序了', () => { [a[k], a[j]] = [a[j], a[k]]; d.moved = plan.value.pinned(); d.order[i] = a })
    }
    const addStay = (id: string, by: number) => {
        const to = Math.min(720, Math.max(15, plan.value.stayOf(id) + by))
        act(`${nameOf(id)}${by > 0 ? '多待' : '少待'} ${Math.abs(by)} 分`, () => { d.moved = plan.value.pinned(); d.stay[id] = to })
    }
    const applyFix = (i: number, id: string) => {
        const f = plan.value.fixOf(i, id), n = nameOf(id)
        if (f.move !== undefined) return move(id, f.move)
        act(f.first ? `先去${n}` : `${n}${f.text}`, () => {
            const seq = plan.value.seq(i)
            d.moved = plan.value.pinned()
            if (f.first) d.order[i] = [id, ...seq.filter(x => x !== id)]
            if (f.stay) d.stay[id] = f.stay
        })
    }
    const addTip = (i: number, id: string) => act(`加了「${nameOf(id)}」`, () => {
        const seq = plan.value.seq(i)
        d.moved = { ...plan.value.pinned(), [id]: i }
        d.picks[id] ||= 1
        d.order[i] = [...seq, id]
    })
    const freeTime = (id: string) => act(`${nameOf(id)}不固定時間了`, () => { const x = d.extra.find(e => e.id === id); if (x) delete x.at; if (d.over[id]) delete d.over[id].at })

    const idOf = (name: string) => `x-${normName(name) || crypto.randomUUID()}`
    /** 自己加一站（搜尋到的、上次沒去成的）；同名的更新位置就好 */
    const addStop = (x: Partial<PlanStop> & { name: string }): string => {
        const id = x.id || idOf(x.name)
        const row: AddedStop = { min: 60, category: 'fun', ...x, id, area: areaFor(x, city.value), city: cityKey.value }
        const i = d.extra.findIndex(e => e.id === id)
        if (i < 0) d.extra.push(row)
        else d.extra[i] = { ...d.extra[i], ...row }
        d.picks[id] ||= 1
        return id
    }
    /** 採用 AI 推薦的站：原本排好的都固定在那天，只加新的 */
    const addFill = (list: FillItem[]) => {
        act(`加了 ${list.length} 站`, () => {
            const m = plan.value.pinned()
            for (const { day, stop, why } of list) {
                if (all.value.some(x => x.id === stop.id)) d.picks[stop.id] ||= 1
                else addStop({ ...stop, note: `${why ? `${why}。` : ''}AI 推薦的，去之前先確認有沒有開` })
                m[stop.id] = day
            }
            d.moved = m
        })
        d.fill = null
    }
    const removeStop = (id: string) => act(`刪掉「${nameOf(id)}」`, () => { setWant(id, 0); d.extra = d.extra.filter(x => x.id !== id) })

    /** 清單裡的一站是不是熱門景點 */
    const matchSpot = (name: string, c = city.value) => c?.spots.find(s => sameName(s.name, name) || sameName(s.local, name))
    /** 貼上的清單放進規劃；寫了日期的固定在那天，照原本的順序 */
    const applyList = (list: ParsedList, places: Record<string, Point>) => {
        const order: Record<number, string[]> = {}
        if (list.startDate) d.startDate = list.startDate
        if (list.days) d.days = Math.min(MAX_PLAN_DAYS, Math.max(list.startDate ? 1 : d.days, list.days))
        for (const it of list.items) {
            if (it.kind === 'transport') continue
            if (it.kind === 'stay') {
                if (!d.hotel.name) d.hotel = { name: it.name, ...(places[it.name] || {}) }
                continue
            }
            const id = addListItem(it, it.kind, places[it.name])
            unplace(id)
            if (it.day !== null && it.day < d.days) { d.moved[id] = it.day; (order[it.day] ||= []).push(id) }
        }
        for (const i in order) d.order[i] = [...(d.order[i] || []), ...order[i]]
    }
    const isMeal = (name: string, kind: PlanStop['category']) => kind === 'food' && !SNACK.test(name) && !['cafe', 'sweet'].includes(guessFood({ title: name, category: 'food' }) || '')
    /** 一次加很多個（Google 地圖清單）；熱門景點裡有的就用那筆，位置比較準 */
    const addPlaces = (list: NewPlace[]) => act(`加了 ${list.length} 個想去的地方`, () => {
        for (const { kind, note, ...x } of list) {
            const at = x.lat != null && x.lng != null ? { lat: x.lat, lng: x.lng } : null, key = normName(x.name)
            const known = city.value?.spots.find(s => (!at || distanceKm(at, s)! < 3) && [s.name, s.local].some(n => normName(n) === key))
            if (known) {
                d.picks[known.id] ||= 1
                d.over[known.id] = { ...d.over[known.id], ...(note ? { note } : {}), ...(x.mapUrl ? { mapUrl: x.mapUrl } : {}) }
                continue
            }
            // 同名的分店不能疊成同一個
            const same = d.extra.find(e => e.id === `x-${key}` && e.city === cityKey.value)
            const branch = same?.lat != null && at && distanceKm(same as Point, at)! > .3
            addStop({ ...x, ...(branch ? { id: `x-${key}-${at.lat.toFixed(3)},${at.lng.toFixed(3)}` } : {}), category: kind, ...(note ? { note } : {}), ...(isMeal(x.name, kind) ? { eat: true } : {}) })
        }
    })
    const addListItem = (it: Pick<ListItem, 'name' | 'at' | 'cost' | 'min'>, kind: PlanStop['category'], p?: Point): string => {
        const known = p ? undefined : matchSpot(it.name)
        const fixed = { ...(it.at !== undefined ? { at: it.at } : {}), ...(it.cost ? { cost: it.cost } : {}) }
        if (known) {
            d.picks[known.id] ||= 1
            d.over[known.id] = { ...d.over[known.id], ...fixed }
            if (it.min) d.stay[known.id] = it.min
            return known.id
        }
        const eat = isMeal(it.name, kind)
        const id = addStop({ name: it.name, ...p, category: kind, min: it.min || 60, ...fixed, ...(eat ? { eat: true, ...(/晚餐|宵夜/.test(it.name) ? { open: 18 * 60 } : {}) } : {}) })
        if (it.min) delete d.stay[id]
        return id
    }

    // ---- 匯入的訂單 ----
    /** 日期、班機時間、住宿照訂單填；票券和訂位變成固定在那天的一站 */
    const addOrders = (list: OrderDraft[]) => {
        d.orders = mergeOrders(d.orders, list)
        const t = tripFromOrders(d.orders, d)
        if (t.startDate) d.startDate = t.startDate
        if (t.days) d.days = t.days
        if (t.arr !== undefined) d.arr = t.arr
        if (t.dep !== undefined) d.dep = t.dep
        if (t.hotel && t.hotel !== d.hotel.name) d.hotel = { name: t.hotel }
        // 已經在挑地方的就不換城市
        const moved = !!t.city && t.city.name !== cityName.value && !Object.keys(d.picks).length && (d.cityId !== 'other' || !d.other.name.trim())
        if (moved) setOther(t.city!.name, t.city!.country)
        for (const o of d.orders) {
            const day = o.kind === 'other' ? Math.round((Date.parse(o.date) - Date.parse(d.startDate)) / 86400000) : -1
            if (day < 0 || day >= d.days) continue
            const name = o.title.trim(), id = addListItem({ name, ...(o.time ? { at: parseTime(o.time) } : {}) }, o.category === 'transport' ? 'fun' : o.category)
            unplace(id)
            d.moved[id] = day
        }
        say(`帶進 ${list.length} 筆訂單${moved ? `，去${t.city!.name}` : ''}，日期和時間看一下對不對`)
    }
    const removeOrder = (id: string) => {
        const o = d.orders.find(x => x.id === id)
        d.orders = d.orders.filter(x => x.id !== id)
        if (o?.kind !== 'other') return
        const spot = matchSpot(o.title), stop = spot?.id || `x-${normName(o.title)}`
        setWant(stop, 0)
        if (spot) delete d.over[stop]?.at
        else d.extra = d.extra.filter(x => x.id !== stop)
    }

    // ---- 草稿 ----
    let saveTimer: ReturnType<typeof setTimeout> | undefined
    const saveNow = () => { clearTimeout(saveTimer); if (d.begun) saveWizardDraft(d, Date.now(), PLAN_DRAFT_KEY) }
    watch(d, () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 300) }, { deep: true })
    onScopeDispose(() => { saveNow(); clearTimeout(toastTimer) })
    const begin = (to: ScreenId) => {
        importFromPick.value = false
        Object.assign(d, emptyDraft(), { begun: true })
        day.value = 0
        snap = null
        return go(to)
    }
    const clear = () => { clearTimeout(saveTimer); d.begun = false; clearWizardDraft(PLAN_DRAFT_KEY) }

    return {
        d, screen, stepIndex, go, back, search, searchFor, toast, closeToast, say, undo, layout,
        city, cityName, country, preset, center, home, homeName, setOther,
        all, added, input, idOf, addFill, wishIds, wishOnly, areaName, plan, meals, placed, score, ready, date, day, curDay, openStop,
        cyclePick, setPace, move, swapDays, redo, shift, addStay, applyFix, addTip, freeTime, addStop, removeStop, matchSpot, applyList, addPlaces, addOrders, removeOrder, openImport, importFromPick, nameOf,
        begin, clear, saveNow,
    }
}
export type PlanFlow = ReturnType<typeof createPlanFlow>
const KEY: InjectionKey<PlanFlow> = Symbol('plan-flow')
export const providePlanFlow = (f: PlanFlow) => provide(KEY, f)
export const usePlanFlow = () => inject(KEY)!

/** 匯入 Google 地圖清單的畫面要用的：五步規劃，或已經建好的行程（加進備案） */
export interface ListImportHost extends Pick<PlanFlow, 'center' | 'importFromPick' | 'cityName' | 'country' | 'setOther' | 'go' | 'addPlaces'> {
    layout: Pick<PlanFlow['layout'], 'isPhone' | 'mode'>
    trip?: {
        /** 在這趟會去的範圍裡 */
        near: (p: Point) => boolean
        /** 行程或備案裡已經有了 */
        has: (name: string, p: Partial<Point>) => boolean
    }
}
const IMPORT_KEY: InjectionKey<ListImportHost> = Symbol('list-import')
export const provideListImport = (h: ListImportHost) => provide(IMPORT_KEY, h)
export const useListImportHost = (): ListImportHost => inject(IMPORT_KEY, null) || usePlanFlow()

export const PACES = ['悠閒', '剛好', '充實']

/** 共用樣式 */
export const CARD = 'bg-white border border-[#EEE8D8] rounded-[20px]'
export const BTN_MAIN = 'h-[52px] w-full rounded-2xl bg-[#E6B422] text-[#2E2C29] text-base font-bold flex items-center justify-center gap-2 disabled:opacity-45'
export const BTN_SUB = 'h-11 px-3 rounded-xl bg-[#F3ECDA] text-[#2E2C29] text-sm font-bold flex items-center justify-center gap-1.5'
export const BTN_ROUND = 'w-11 h-11 shrink-0 rounded-xl border border-[#E1D9C4] bg-white text-xl font-bold text-[#2E2C29] disabled:opacity-35'
export const INPUT = 'w-full min-w-0 h-12 px-3.5 rounded-xl border border-[#E1D9C4] bg-white text-base text-[#2E2C29]'
/** 選到的底色深、沒選到的白 */
export const chip = (on: boolean) => `min-h-11 px-3.5 rounded-xl text-sm font-bold border whitespace-nowrap ${on ? 'bg-[#2E2C29] border-[#2E2C29] text-white' : 'bg-white border-[#E1D9C4] text-[#33312D]'}`
export const seg = (on: boolean) => `flex-1 h-11 rounded-xl text-sm font-bold ${on ? 'bg-white text-[#2E2C29] shadow-sm' : 'text-[#5F5A50]'}`
