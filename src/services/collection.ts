/**
 * 圖鑑的存取：每一趟「去了哪些地方」存一份（TripFacts），貼紙和數字都從這裡算出來。
 * - 一定先存在這台裝置（localStorage）；雲端行程登入後再同步到自己帳號底下 users/{uid}/collection/{tripId}（見 firestore.rules）
 *   規則還沒更新、或寫不上去時，照樣留在這台裝置
 * - 旅途中按「到了」、或那天過完，就自動更新；以前的行程打開圖鑑時自動補上
 * - 行程刪掉了，收集到的還在（跟旅行護照一樣）
 * - 每種類型要擺哪一張（_me）、阿琵的衣櫃（_wardrobe，services/wardrobe.ts）也放在這裡，用 myDoc 存
 * 範例行程不算，只在「看範例」時算給人看。
 */
import { computed, reactive, ref, watch, shallowRef, type ShallowRef } from 'vue'
import { getFirebase } from './firebase'
import { actual, stopsOfTrip } from './actual'
import { syncState } from './cloudSync'
import { diary, type DiaryEntry } from './diary'
import { journalDone, journalId } from './journal'
import { diariesOfTrip, passportEntries } from './passport'
import { cityName, onePhone, secret, secretOn } from './secret'
import { inLong, loadBook, longList } from './longGame'
import { soloGame } from './solo'
import { isSolo, longFactOf, type LongFact } from '../utils/secretAward'
import { soloFactOf, soloHits } from '../utils/solo'
import { stampBox } from './stampBox'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { useTripListStore, getTripStorageKey } from '../stores/tripList'
import { useTripStore } from '../stores/trip'
import { normalizeSavedTrip } from '../stores/tripCore/migrations'
import { createDefaultCurrencies } from '../stores/tripCore/defaults'
import { buildCollection, buildTripFacts, factsFromPassport, factsKey, FACTS_VERSION, needsRegions, stickerLabel, type AirportTable, type Companion, type Picks, type RegionData, type TripFacts } from '../utils/collection'
import { SECRET_ACHIEVEMENTS, type AchievementId } from '../data/achievements'
import { localIsoDate } from '../utils/today'

const KEY = 'easy_trip_collection_v1:'
const TOLD_KEY = 'easy_trip_collection_told_v1'
const SEEN_KEY = 'easy_trip_collection_seen_v1'
const LOCAL = 'me'
type Facts = Record<string, TripFacts>

const box = reactive({ uid: '', local: {} as Facts, cloud: {} as Facts, localOnly: false })
export const collectionState = box
/** 雲端上 _ 開頭的文件（不是行程） */
let cloudDocs: { mine: Record<string, unknown>; settled: boolean } = { mine: {}, settled: false }
const myDocs: { load(): void; merge(): void; forget(uid: string): void }[] = []

function readJson<T>(key: string, fallback: T): T {
    try {
        const raw = JSON.parse(localStorage.getItem(key) || 'null')
        return raw && typeof raw === 'object' ? raw : fallback
    } catch { return fallback }
}
const read = (uid: string) => readJson<Facts>(KEY + uid, {})
function save(uid: string, facts: Facts) {
    try { localStorage.setItem(KEY + uid, JSON.stringify(facts)) } catch (e) { console.warn('[collection] 這台裝置存不下', e) }
}

/** 全部的行程；護照裡有、但還沒整理過的舊行程先用護照的足跡算 */
export const allFacts = computed<Facts>(() => {
    const out: Facts = { ...box.cloud }, key = (e: { start: string; title: string }) => `${e.start}|${e.title}`
    const seen = new Set(Object.values(out).map(key))
    // 本機行程上傳後換了 id，同一趟只算一次
    for (const [id, f] of Object.entries(box.local)) if (!out[id] && !seen.has(key(f))) { out[id] = f; seen.add(key(f)) }
    for (const [id, e] of Object.entries(passportEntries.value)) if (!out[id] && !seen.has(key(e))) out[id] = factsFromPassport(e)
    return out
})
/** 縣市的外形和機場位置：去過城市名單以外的地方才載入 */
export const regionData = shallowRef<RegionData | null>(null)
let regionsLoading: Promise<void> | null = null
function loadRegions() {
    regionsLoading ||= Promise.all([import('../data/regions'), loadAirports()]).then(([m, table]) => {
        // 機場清單沒載到就先不算，不然機場會變成縣市貼紙
        if (!Object.keys(table).length) throw new Error('沒有機場清單')
        regionData.value = { maps: m.REGIONS, airports: table }
    }).catch(e => { regionsLoading = null; console.warn('[collection] 縣市資料載不到，晚點再補縣市貼紙', e) })
    return regionsLoading
}
export const collection = computed(() => buildCollection(allFacts.value, { stamps: stampBox.list.map(s => s.createdAt), picks: picks.data.value.picks, regions: regionData.value, secret: secretOn.value }))

// ---- 雲端 ----
let unsub: (() => void) | null = null
/** 上次送出的內容：同樣的內容不重送，免得被拒絕時一直重試 */
const sent = new Map<string, string>()

const push = (uid: string, id: string, f: TripFacts) => send(uid, id, factsKey(f), f)
async function send(uid: string, id: string, body: string, data: object) {
    if (sent.get(id) === body) return
    sent.set(id, body)
    try {
        const { db } = await getFirebase()
        const { doc, setDoc } = await import('firebase/firestore')
        // Firestore 不收 undefined：先轉一次 JSON 拿掉
        await setDoc(doc(db, 'users', uid, 'collection', id), JSON.parse(JSON.stringify(data)))
        if (box.uid === uid) box.localOnly = false
    } catch (e) {
        console.warn('[collection] 沒有同步到雲端，先存在這台裝置', e)
        if (box.uid === uid) box.localOnly = true
    }
}
async function watchCloud(uid: string) {
    const { db } = await getFirebase()
    const { collection: col, onSnapshot } = await import('firebase/firestore')
    if (box.uid !== uid) return
    unsub = onSnapshot(col(db, 'users', uid, 'collection'), snap => {
        const cloud: Facts = {}, merged: Facts = { ...box.cloud }
        const mine: Record<string, unknown> = {}
        snap.docs.forEach(d => { if (d.id.startsWith('_')) mine[d.id] = d.data(); else cloud[d.id] = d.data() as TripFacts })
        cloudDocs = { mine, settled: !snap.metadata.fromCache && !snap.metadata.hasPendingWrites }
        myDocs.forEach(d => d.merge())
        for (const [id, f] of Object.entries(cloud)) if (!merged[id] || f.updatedAt >= merged[id].updatedAt) merged[id] = f
        box.cloud = merged
        save(uid, merged)
        // 這台裝置有比較新的（離線時、規則還沒更新時存的）就補送
        if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) {
            for (const [id, f] of Object.entries(merged)) if (!cloud[id] || factsKey(cloud[id]) !== factsKey(f)) void push(uid, id, f)
        }
    }, e => { console.warn('[collection] 讀取失敗，先用這台裝置的紀錄', e); box.localOnly = true })
}

/** 自己帳號底下的一份文件（貼紙要擺哪張、衣櫃）：先存這台裝置，比較新的留著，這台裝置比較新就補送。
 * join：舊的那份還有東西要留時，補進新的那份；沒有要補的要回傳原本的 base */
export function myDoc<T extends object>(id: `_${string}`, key: string, clean: (raw: unknown) => T, join: (base: T, other: T) => T = base => base) {
    const data = shallowRef(clean(null)) as ShallowRef<T>
    let at = ''
    const push = () => { if (box.uid) void send(box.uid, id, at + JSON.stringify(data.value), { v: 1, ...data.value, updatedAt: at }) }
    const store = () => { try { localStorage.setItem(key + (box.uid || LOCAL), JSON.stringify({ ...data.value, updatedAt: at })) } catch (e) { console.warn('[collection] 這台裝置存不下', e) } }
    const doc = {
        load() {
            const raw = readJson<{ updatedAt?: string } | null>(key + (box.uid || LOCAL), null)
            data.value = clean(raw)
            at = raw?.updatedAt || ''
            doc.merge()
        },
        merge() {
            const cloud = cloudDocs.mine[id] as { updatedAt?: string } | undefined
            let same = false
            if (cloud?.updatedAt) {
                const theirs = clean(cloud), mine = data.value, newer = cloud.updatedAt > at
                data.value = newer ? join(theirs, mine) : join(mine, theirs)
                // 雲端少了這台裝置才有的東西，也要補送
                same = join(theirs, data.value) === theirs
                if (newer) at = cloud.updatedAt
                if (newer || data.value !== mine) store()
            }
            if (!cloudDocs.settled || !at || (same && at === cloud?.updatedAt)) return
            if (at === cloud?.updatedAt) { at = new Date().toISOString(); store() }
            push()
        },
        set(v: T) { data.value = clean(v); at = new Date().toISOString(); store(); push() },
        forget(uid: string) { localStorage.removeItem(key + uid); data.value = clean(null); at = '' },
    }
    myDocs.push(doc)
    doc.load()
    return { data, set: doc.set }
}
const picks = myDoc<{ picks: Picks }>('_me', 'easy_trip_collection_picks_v1:', raw => ({ picks: { ...(raw as { picks?: Picks } | null)?.picks } }))
/** 這種類型外面要擺哪個地方的貼紙；key 是 Sticker.key */
export function pickSticker(key: string) {
    const cut = key.indexOf('|'), id = key.slice(0, cut), place = key.slice(cut + 1), now = picks.data.value.picks
    if (cut > 0 && now[id] !== place) picks.set({ picks: { ...now, [id]: place } })
}

/** 走完的行程和「和誰去」，新的在前面 */
export const finishedTrips = computed(() => {
    const today = localIsoDate(new Date())
    return [...Object.entries(box.cloud), ...Object.entries(box.local)].filter(([id, f]) => f.end && f.end < today && allFacts.value[id] === f)
        .map(([id, f]) => ({ id, title: f.title, start: f.start, with: f.with, group: !!f.hits.together })).sort((a, b) => b.start.localeCompare(a.start))
})
export function setCompanion(id: string, who: Companion) {
    const cloud = !!box.cloud[id], f = cloud ? box.cloud[id] : box.local[id]
    if (f) saveFacts(id, { ...f, with: who, updatedAt: new Date().toISOString() }, cloud)
}

/** 存一趟；內容沒變就不寫 */
export function saveFacts(id: string, facts: TripFacts, cloud: boolean) {
    const before = cloud ? box.cloud[id] : box.local[id]
    // 手札只存在一台裝置：別台裝置算不到，已經拿到的先留著
    if (before?.hits?.book && !facts.hits.book) facts.hits.book = before.hits.book
    if (before?.with && !facts.with) facts.with = before.with
    // 祕密行動只有打開那趟行程時讀得到（共用一支手機的，只有那支有）：沒算到就留著以前的
    if (before?.sec && !facts.sec) {
        facts.sec = before.sec
        for (const [k, d] of Object.entries(before.hits)) if (SECRET_ACHIEVEMENTS.has(k)) facts.hits[k as AchievementId] = d
    }
    // 「昨天的旅人」只存在玩的那支手機：別支手機算不到，也留著
    if (before && facts.sec && before.hits.yesterday && !facts.hits.yesterday) {
        for (const k of ['yesterday', 'noskip', 'seethru'] as const) if (before.hits[k]) facts.hits[k] = before.hits[k]
        facts.sec = { ...facts.sec, longs: [...(before.sec?.longs || []).filter(isSolo), ...(facts.sec.longs || [])] }
    }
    if (before?.hits.mailed && !facts.hits.mailed) facts.hits.mailed = before.hits.mailed
    if (before && factsKey(before) === factsKey(facts)) return
    if (cloud) {
        if (!box.uid) return
        box.cloud = { ...box.cloud, [id]: facts }
        save(box.uid, box.cloud)
        void push(box.uid, id, facts)
    } else {
        box.local = { ...box.local, [id]: facts }
        save(LOCAL, box.local)
    }
}

// ---- 整理一趟 ----
let airports: Promise<AirportTable> | null = null
const loadAirports = () => (airports ||= import('../data/airports.json').then(m => m.default as AirportTable).catch(e => { airports = null; console.warn('[collection] 機場清單載不到', e); return {} }))

/** 手札關掉時加一，讓「手札完成」重新算 */
const bump = ref(0)
export const recheckCollection = () => { bump.value++ }

type TripLike = Pick<ReturnType<typeof normalizeSavedTrip>, 'title' | 'startDate' | 'days' | 'expenses' | 'travelers' | 'settings'> & { currencies?: ReturnType<typeof normalizeSavedTrip>['currencies'] }
async function factsOf(trip: TripLike, o: { /** 手札代號 */ journal: string; stops: Parameters<typeof buildTripFacts>[0]['actual']; diaries: DiaryEntry[]; myUid: string; secret?: Parameters<typeof buildTripFacts>[0]['secret']; now?: Date }) {
    const [table, done] = await Promise.all([loadAirports(), journalDone(o.journal).catch(() => false)])
    return buildTripFacts({
        title: trip.title, startDate: trip.startDate, days: trip.days, actual: o.stops, diaries: o.diaries, myUid: o.myUid,
        people: Math.max(1, trip.travelers.length), budget: trip.settings.budget, expenses: trip.expenses,
        base: trip.settings.currency || 'JPY', currencies: trip.currencies || createDefaultCurrencies(), airports: table, bookDone: done, secret: o.secret, now: o.now,
    })
}

/** App.vue 呼叫一次 */
export function startCollection() {
    const auth = useAuthStore(), list = useTripListStore(), store = useTripStore()
    box.local = read(LOCAL)
    myDocs.forEach(d => d.load())
    watch(() => auth.user?.uid || '', uid => {
        unsub?.()
        unsub = null
        sent.clear()
        Object.assign(box, { uid, cloud: uid ? read(uid) : {}, localOnly: false })
        cloudDocs = { mine: {}, settled: false }
        myDocs.forEach(d => d.load())
        if (uid) watchCloud(uid).catch(e => { console.warn('[collection]', e); box.localOnly = true })
    }, { immediate: true })

    // 目前這趟：出發了、不是範例、日記和實際紀錄讀好了、雲端行程同步好了
    const today = ref(localIsoDate(new Date()))
    document.addEventListener('visibilitychange', () => { if (!document.hidden) today.value = localIsoDate(new Date()) })
    const ready = computed(() => {
        const id = list.activeTripId, meta = list.activeTrip
        if (!id || !meta || store.id !== id || !store.startDate || store.startDate > today.value || list.isPristineExample(id)) return null
        if (!diary.loaded || diary.tripId !== id || actual.tripId !== id) return null
        if (meta.cloud && (!box.uid || syncState.tripId !== id || syncState.status !== 'synced')) return null
        return { id, cloud: !!meta.cloud }
    })
    /** 這趟玩完的每一天 */
    const played = () => secret.tripId === ready.value?.id ? Object.values(secret.days).filter(d => d.end) : []
    /** 揭曉過的長篇劇本殺 */
    const longDone = () => secret.tripId === ready.value?.id ? longList.value.filter(l => l.g.end && inLong(l.g)) : []
    /** 「昨天的旅人」只存在這支手機 */
    const soloDone = () => { const g = secret.tripId === ready.value?.id ? soloGame.value : null, hits = g ? soloHits(g) : {}; return g && Object.keys(hits).length ? { hits, ...(g.end ? { fact: soloFactOf(g) } : {}) } : undefined }
    const longFacts = (): Promise<LongFact[]> => Promise.all(longDone().map(async l => longFactOf(await loadBook(l.g), l.g, l.g.end!.d)))
    let timer: ReturnType<typeof setTimeout> | undefined
    watch(() => ready.value && JSON.stringify([ready.value, played().map(d => d.date), longDone().map(l => l.doc), soloDone(), store.settings.destination?.city, today.value, bump.value, store.title, store.startDate, store.days, store.expenses, store.travelers.length, store.settings.budget, actual.stops, Object.values(diary.entries).map(e => [e.date, e.uid, !!e.text, e.photos?.length])]), key => {
        clearTimeout(timer)
        if (!key) return
        timer = setTimeout(async () => {
            const r = ready.value
            if (!r) return
            try {
                const facts = await factsOf(store, { journal: journalId(r.id, r.cloud ? box.uid : ''), stops: actual.stops, diaries: Object.values(diary.entries), myUid: diary.myId, secret: { longs: await longFacts(), solo: soloDone(), days: played(), me: onePhone.value ? null : secret.uid, city: cityName(store.settings.destination?.city) } })
                if (facts && ready.value?.id === r.id) saveFacts(r.id, facts, r.cloud)
            } catch (e) { console.warn('[collection] 沒有算好', e) }
        }, 1500)
    }, { immediate: true })

    watch(allFacts, f => { if (!regionData.value && needsRegions(f)) void loadRegions() }, { immediate: true })
    startTelling()
}

const readSet = (key: string) => new Set(readJson<string[]>(key, []))
const saveSet = (key: string, s: Set<string>) => { try { localStorage.setItem(key, JSON.stringify([...s])) } catch { /* 存不下就算了，下次再說一次 */ } }

/** 拿到新貼紙時說一聲；一次很多張就合成一句 */
function startTelling() {
    const notify = useNotificationStore(), told = readSet(TOLD_KEY)
    let timer: ReturnType<typeof setTimeout> | undefined
    watch(() => collection.value.stickers.map(s => s.key).join(), () => {
        clearTimeout(timer)
        timer = setTimeout(() => {
            const news = collection.value.stickers.filter(s => !told.has(s.key))
            if (!news.length) return
            news.forEach(s => told.add(s.key))
            saveSet(TOLD_KEY, told)
            const first = stickerLabel(news[0].id, news[0].name)
            notify.add(news.length === 1 ? `拿到新貼紙「${first}」，收在旅行護照的圖鑑` : `拿到 ${news.length} 張新貼紙，收在旅行護照的圖鑑`, 'success', 6000)
        }, 1200)
    })
}

/** 看過的貼紙：沒看過的標「新」 */
const seen = ref(readSet(SEEN_KEY))
export const newStickers = computed(() => new Set(collection.value.stickers.map(s => s.key).filter(id => !seen.value.has(id))))
export function markStickersSeen(ids: Iterable<string>) {
    const next = new Set([...seen.value, ...ids])
    if (next.size === seen.value.size) return
    seen.value = next
    saveSet(SEEN_KEY, next)
}

/** 這台裝置上出發過、但還沒整理（或回來後還沒重算）的行程，一次補上 */
export async function fillPastTrips(): Promise<void> {
    const list = useTripListStore(), today = localIsoDate(new Date())
    for (const meta of list.trips) {
        if (meta.id === list.activeTripId || (meta.cloud && !box.uid) || list.isPristineExample(meta.id)) continue
        const have = (meta.cloud ? box.cloud : box.local)[meta.id]
        // 結束後才算的就是最後結果，不用每次重算
        if (have?.v === FACTS_VERSION && localIsoDate(new Date(have.updatedAt)) > have.end) continue
        const raw = localStorage.getItem(getTripStorageKey(meta.id))
        if (!raw) continue
        try {
            const trip = normalizeSavedTrip(JSON.parse(raw)), uid = meta.cloud ? box.uid : ''
            if (!trip.startDate || trip.startDate > today) continue
            const [stops, diaries] = await Promise.all([stopsOfTrip(meta.id, uid), diariesOfTrip(meta.id, !!meta.cloud)])
            const facts = await factsOf(trip, { journal: journalId(meta.id, uid), stops, diaries, myUid: uid || LOCAL })
            if (facts) saveFacts(meta.id, facts, !!meta.cloud)
        } catch (e) { console.warn('[collection] 整理失敗', meta.id, e) }
    }
}

/** 「看範例」：用範例行程走完之後的樣子算一份，不會存起來 */
export async function exampleFacts(): Promise<Facts> {
    const [{ EXAMPLE_TRIP }, { buildExampleActual }, { buildExampleDiary }] = await Promise.all([import('../data/exampleTrip'), import('../data/exampleActual'), import('../data/exampleDiary')])
    const trip = normalizeSavedTrip(JSON.parse(JSON.stringify(EXAMPLE_TRIP)))
    trip.days.forEach((d, i) => d.events.forEach((e, j) => { e.id ||= `ex_${i}_${j}` }))
    const facts = await factsOf(trip, { journal: 'example', stops: buildExampleActual(trip.days, trip.startDate), diaries: Object.values(buildExampleDiary(trip.days)), myUid: LOCAL, now: new Date(2027, 0, 10, 12) })
    if (facts && needsRegions({ example: facts })) await loadRegions()
    return facts ? { example: { ...facts, with: 'friends' } } : {}
}
export const EXAMPLE_TODAY = '2027-01-10'

/** 本機行程上傳、或雲端行程改回本機後 id 會換，紀錄要跟著走。uid 空字串是本機 */
export function moveFacts(from: string, to: string, fromUid: string, toUid: string) {
    const source = fromUid ? box.cloud : box.local, f = source[from]
    if (!f) return
    saveFacts(to, f, !!toUid)
    if (fromUid) void deleteFacts(from, fromUid).catch(e => console.warn('[collection] 舊的紀錄沒有刪掉', e))
    else { box.local = without(box.local, from); save(LOCAL, box.local) }
}
const without = (f: Facts, id: string) => { const { [id]: _gone, ...rest } = f; return rest }
async function deleteFacts(id: string, uid: string) {
    box.cloud = without(box.cloud, id)
    save(uid, box.cloud)
    const { db } = await getFirebase()
    const { doc, deleteDoc } = await import('firebase/firestore')
    await deleteDoc(doc(db, 'users', uid, 'collection', id))
}

/** 刪除帳號時：刪掉雲端和這台裝置上屬於這個帳號的圖鑑（本機行程的留著） */
export async function deleteMyCollection(uid: string) {
    localStorage.removeItem(KEY + uid)
    box.cloud = {}
    myDocs.forEach(d => d.forget(uid))
    const { db } = await getFirebase()
    const { collection: col, getDocs, deleteDoc } = await import('firebase/firestore')
    const snap = await getDocs(col(db, 'users', uid, 'collection'))
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)))
}
