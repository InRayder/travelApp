/**
 * 想去池：大家對攻略投票（想去、都可以、不想去，再選一個最想去）、留言。
 *
 * 投票與留言不放進攻略文件，因為只能看、只能記帳的旅伴也要能投票，
 * 而且多人同時按也不會互相蓋掉：
 *   trips/{tripId}/votes/{uid}        { picks: { [guideId]: Pick }, updatedAt }
 *   trips/{tripId}/votes/guest_…      沒登入、從連結投的人；round 是這一輪投到哪了；add_… 是大家提的地方。
 *                                     這三種只有伺服器能寫，見 api/_lib/voteHandler.js
 *   trips/{tripId}/comments/{id}      { guideId, uid, name, text, createdAt }
 * 本機行程（沒上傳雲端）只有自己，存在 localStorage。
 */
import { computed, reactive, watch } from 'vue'
import type { Guide } from '../stores/types'
import { getFirebase } from './firebase'
import { notifyCompanions } from './pushReminders'
import { getCloudUser, syncState } from './cloudSync'
import { useTripListStore } from '../stores/tripList'
import { useTripStore } from '../stores/trip'
import { useAuthStore } from '../stores/auth'
import { ownerSelfId } from '../utils/travelers'
import { EXAMPLE_POOL, EXAMPLE_POOL_NAMES } from '../data/examplePool'

/** must 是最想去（也算想去），舊版 App 叫「一定要」 */
export type Pick = 'must' | 'love' | 'ok' | 'no'
export const PICK_NAME: Record<Pick, string> = { must: '最想去', love: '想去', ok: '都可以', no: '不想去' }
export const wants = (p?: Pick | null): p is 'love' | 'must' => p === 'love' || p === 'must'

/** 沒登入、從連結投的人。tid 是名單上的哪一位，自己打名字的沒有 */
export interface Guest { name: string; tid?: string; picks: Record<string, Pick> }
/** 旅伴從連結提的地方，還沒收進攻略 */
export interface PlaceIdea { id: string; name: string; by: string }
/** 這一輪投到哪了 */
export interface Round {
    /** 什麼時候請大家投的 */
    at?: string
    by?: string
    expiresAt?: number
    /** 連結還有沒有效，作廢的沒有 */
    code?: string
    /** 決定要去、排進行程的 */
    done?: { id: string; name: string; date: string }[]
    /** 這次先不去的：票還在，不再請大家投 */
    closed?: string[]
    updatedAt?: string
}
export interface Voter { id: string; name: string }

export interface PoolComment {
    id: string
    guideId: string
    uid: string
    name: string
    text: string
    createdAt: string
}

export const LOCAL_VOTER = 'me'
const LOCAL_KEY = 'easy_trip_ideas_v1:'
export const MAX_COMMENT = 300

export const ideaPool = reactive({
    tripId: '',
    cloud: false,
    /** 投票的人（雲端是 uid，本機行程是 'me'） */
    myId: LOCAL_VOTER,
    votes: {} as Record<string, Record<string, Pick>>,
    comments: [] as PoolComment[],
    /** 本機行程裡其他人的名字（範例行程的示範旅伴） */
    names: {} as Record<string, string>,
    guests: {} as Record<string, Guest>,
    adds: [] as PlaceIdea[],
    round: {} as Round,
    /** 雲端的票讀到了沒：還沒讀到就說「還沒投」會嚇到人 */
    ready: false,
})

const SHARED_KEY = 'easy_trip_pool_shared_v1:'

/**
 * 投票、留言只在有旅伴時才出現：
 * - 雲端行程有其他成員（含已經被移出、但留下過票或留言的）
 * - 已經有任何票或留言，或請大家投過票
 * 出現過一次就記住，之後旅伴退出也不會消失。
 */
export const poolVisible = computed(() => {
    if (!ideaPool.tripId) return false
    if (sharedTrips.has(ideaPool.tripId)) return true
    const hasData = ideaPool.comments.length > 0 || Object.values(ideaPool.votes).some(p => p && Object.keys(p).length > 0)
    const hasMembers = ideaPool.cloud && syncState.tripId === ideaPool.tripId && syncState.members.length > 1
    return hasData || hasMembers || !!ideaPool.round.at || Object.keys(ideaPool.guests).length > 0
})
const sharedTrips = reactive(new Set<string>())
function loadShared(tripId: string) {
    if (tripId && localStorage.getItem(SHARED_KEY + tripId) === '1') sharedTrips.add(tripId)
}
watch(poolVisible, v => {
    if (v && ideaPool.tripId && !sharedTrips.has(ideaPool.tripId)) {
        sharedTrips.add(ideaPool.tripId)
        localStorage.setItem(SHARED_KEY + ideaPool.tripId, '1')
    }
})

let unsubs: Array<() => void> = []

function stop() {
    unsubs.forEach(u => u())
    unsubs = []
}

function loadLocal(tripId: string) {
    try {
        const stored = localStorage.getItem(LOCAL_KEY + tripId)
        // 範例行程第一次打開：放旅伴的示範投票與留言（之後存在這台裝置上）
        if (stored === null && useTripListStore().isPristineExample(tripId)) {
            ideaPool.votes = JSON.parse(JSON.stringify(EXAMPLE_POOL.votes))
            ideaPool.comments = EXAMPLE_POOL.comments.map(c => ({ ...c }))
            ideaPool.names = { ...EXAMPLE_POOL_NAMES }
            saveLocal()
            return
        }
        const raw = JSON.parse(stored || '{}')
        ideaPool.votes = raw.votes && typeof raw.votes === 'object' ? raw.votes : {}
        ideaPool.comments = Array.isArray(raw.comments) ? raw.comments : []
        ideaPool.names = raw.names && typeof raw.names === 'object' ? raw.names : {}
        ideaPool.round = raw.round && typeof raw.round === 'object' ? raw.round : {}
    } catch {
        ideaPool.votes = {}
        ideaPool.comments = []
        ideaPool.names = {}
        ideaPool.round = {}
    }
}

function saveLocal() {
    localStorage.setItem(LOCAL_KEY + ideaPool.tripId, JSON.stringify({ votes: ideaPool.votes, comments: ideaPool.comments, names: ideaPool.names, round: ideaPool.round }))
}

async function watchCloud(tripId: string) {
    const { db } = await getFirebase()
    const { collection, onSnapshot } = await import('firebase/firestore')
    if (ideaPool.tripId !== tripId) return
    unsubs.push(onSnapshot(collection(db, 'trips', tripId, 'votes'), snap => {
        const votes: Record<string, Record<string, Pick>> = {}, guests: Record<string, Guest> = {}, adds: PlaceIdea[] = []
        let round: Round = {}
        snap.docs.forEach(d => {
            const v = d.data(), picks = { ...(v.picks || {}) }
            if (d.id === 'round') round = v as Round
            else if (d.id.startsWith('add_')) { if (v.add?.id && v.add?.name) adds.push(v.add) }
            else if (d.id.startsWith('guest_')) guests[d.id] = { name: String(v.name || '旅伴'), ...(v.tid ? { tid: String(v.tid) } : {}), picks }
            else votes[d.id] = picks
        })
        Object.assign(ideaPool, { votes, guests, adds, round, ready: true })
    }, e => console.warn('想去池投票讀取失敗', e)))
    unsubs.push(onSnapshot(collection(db, 'trips', tripId, 'comments'), snap => {
        ideaPool.comments = snap.docs
            .map(d => ({ id: d.id, ...(d.data() as Omit<PoolComment, 'id'>) }))
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    }, e => console.warn('想去池留言讀取失敗', e)))
}

/** 切換行程或登入狀態時重新接上（App.vue 呼叫一次） */
export function startIdeaPool() {
    const list = useTripListStore()
    const auth = useAuthStore()
    watch(
        () => [list.activeTripId, !!list.activeTrip?.cloud, auth.user?.uid || ''] as const,
        ([tripId, cloud, uid]) => {
            stop()
            ideaPool.tripId = tripId
            ideaPool.cloud = cloud && !!uid
            ideaPool.myId = ideaPool.cloud ? uid : LOCAL_VOTER
            ideaPool.votes = {}
            ideaPool.comments = []
            ideaPool.names = {}
            Object.assign(ideaPool, { guests: {}, adds: [], round: {}, ready: !ideaPool.cloud })
            loadShared(tripId)
            if (ideaPool.cloud) watchCloud(tripId).catch(e => console.warn(e))
            else loadLocal(tripId)
        },
        { immediate: true },
    )
}

/** 設定我對一篇攻略的票（null 取消） */
export const setPick = (guideId: string, pick: Pick | null) => setPicks({ [guideId]: pick })

/** 一次改幾張票。只送有改的那幾個：雲端的票還沒讀到、或另一台手機剛投過，都不會被蓋掉 */
export async function setPicks(change: Record<string, Pick | null>) {
    if (!useTripStore().guardArchived()) return
    const mine = { ...(ideaPool.votes[ideaPool.myId] || {}) }
    for (const [id, p] of Object.entries(change)) { if (p) mine[id] = p; else delete mine[id] }
    ideaPool.votes = { ...ideaPool.votes, [ideaPool.myId]: mine }
    if (!ideaPool.cloud) return saveLocal()
    const { db } = await getFirebase()
    const { doc, setDoc, deleteField } = await import('firebase/firestore')
    await setDoc(doc(db, 'trips', ideaPool.tripId, 'votes', ideaPool.myId), {
        picks: Object.fromEntries(Object.entries(change).map(([id, p]) => [id, p || deleteField()])), updatedAt: new Date().toISOString(),
    }, { merge: true })
}

/** 本機行程（範例、還沒登入）的這一輪，存在這台裝置 */
export function setLocalRound(r: Partial<Round>) {
    ideaPool.round = { ...ideaPool.round, ...r }
    saveLocal()
}

export async function addComment(guideId: string, text: string, name: string) {
    const clean = text.trim().slice(0, MAX_COMMENT)
    if (!clean || !useTripStore().guardArchived()) return
    const entry = { guideId, uid: ideaPool.myId, name: name.slice(0, 40) || '我', text: clean, createdAt: new Date().toISOString() }
    if (!ideaPool.cloud) {
        ideaPool.comments = [...ideaPool.comments, { id: crypto.randomUUID(), ...entry }]
        return saveLocal()
    }
    const { db } = await getFirebase()
    const { collection, addDoc } = await import('firebase/firestore')
    const tripId = ideaPool.tripId
    const ref = await addDoc(collection(db, 'trips', tripId, 'comments'), entry)
    notifyCompanions(tripId, 'comment', ref.id)
}

export async function deleteComment(id: string) {
    if (!useTripStore().guardArchived()) return
    if (!ideaPool.cloud) {
        ideaPool.comments = ideaPool.comments.filter(c => c.id !== id)
        return saveLocal()
    }
    const { db } = await getFirebase()
    const { doc, deleteDoc } = await import('firebase/firestore')
    await deleteDoc(doc(db, 'trips', ideaPool.tripId, 'comments', id))
}

/** 投票人的顯示名稱：雲端用綁定的旅伴名字，沒綁定用帳號名字 */
export function voterName(id: string): string {
    if (id === LOCAL_VOTER) return '我'
    const m = syncState.members.find(x => x.uid === id)
    if (!m) return ideaPool.guests[id]?.name || ideaPool.names[id] || '旅伴'
    const store = useTripStore()
    return (m.traveler && store.travelerNames[m.traveler]) || m.name || '旅伴'
}

/** 沒登入時投的票，登入認領名字後算在那個人身上；自己在 App 裡改過的為準 */
export const ballots = computed<Record<string, Record<string, Pick>>>(() => {
    const guests = Object.entries(ideaPool.guests)
    if (!guests.length) return ideaPool.votes
    const out = { ...ideaPool.votes }
    for (const [id, g] of guests) {
        const m = g.tid && syncState.tripId === ideaPool.tripId ? syncState.members.find(x => x.traveler === g.tid) : undefined
        if (m) out[m.uid] = { ...g.picks, ...out[m.uid] }
        else out[id] = g.picks
    }
    return out
})

/** 要投票的人：登入的旅伴、名單上還沒人認領的名字、自己打名字投的。自己排第一個 */
export const voters = computed<Voter[]>(() => {
    const store = useTripStore(), out: Voter[] = [{ id: ideaPool.myId, name: '我' }]
    const push = (v: Voter) => { if (!out.some(x => x.id === v.id)) out.push(v) }
    if (!ideaPool.cloud) {
        Object.entries(ideaPool.names).forEach(([id, name]) => push({ id, name }))
        return out
    }
    const members = syncState.tripId === ideaPool.tripId ? syncState.members : []
    members.forEach(m => push({ id: m.uid, name: voterName(m.uid) }))
    if (store.id === ideaPool.tripId && members.length) {
        const self = ownerSelfId(store.travelerList, members)
        for (const t of store.travelerList) {
            if (t.id === self || members.some(m => m.traveler === t.id)) continue
            push({ id: Object.entries(ideaPool.guests).find(([, g]) => g.tid === t.id)?.[0] || `t:${t.id}`, name: t.name })
        }
    }
    // 名單上拿掉的名字不算；自己打名字的算
    Object.entries(ideaPool.guests).forEach(([id, g]) => { if (!g.tid) push({ id, name: g.name }) })
    return out
})

export interface Tally {
    /** 想去（不含最想去）、最想去幾個人 */
    love: number
    must: number
    /** 排序用：越多人想去越前面，一樣多就看誰不想去、誰最想去 */
    score: number
    mine: Pick | null
    /** 想去的人，最想去的排前面 */
    voters: { id: string; name: string; pick: Pick }[]
    /** 說都可以、不想去的名字 */
    ok: string[]
    no: string[]
    comments: number
}

export function tallyOf(guideId: string, votes = ballots.value, comments = ideaPool.comments, myId = ideaPool.myId): Tally {
    const yes: Tally['voters'] = [], ok: string[] = [], no: string[] = []
    for (const [id, picks] of Object.entries(votes)) {
        const p = picks?.[guideId]
        if (wants(p)) yes.push({ id, name: voterName(id), pick: p })
        else if (p === 'ok') ok.push(voterName(id))
        else if (p === 'no') no.push(voterName(id))
    }
    yes.sort((a, b) => (a.pick === b.pick ? 0 : a.pick === 'must' ? -1 : 1))
    const must = yes.filter(v => v.pick === 'must').length
    return {
        love: yes.length - must, must, score: yes.length * 10_000 - no.length * 100 + must,
        mine: votes[myId]?.[guideId] || null,
        voters: yes, ok, no,
        comments: comments.filter(c => c.guideId === guideId).length,
    }
}

/** 攻略在想去池的代號：用攻略 id，舊資料沒有 id 時用標題 */
export const poolIdOf = (key: string, guide: Guide) => guide.id || key

/** 想去池排序：想去的人數＞不想去的少＞最想去＞原順序 */
export function rankPool<T extends { key: string; guide: Guide }>(items: T[]): T[] {
    return items
        .map((it, i) => ({ it, i, s: tallyOf(poolIdOf(it.key, it.guide)).score }))
        .sort((a, b) => b.s - a.s || a.i - b.i)
        .map(x => x.it)
}

export function myCommentName(): string {
    const user = getCloudUser()
    if (!ideaPool.cloud || !user) return '我'
    return voterName(user.uid) === '旅伴' ? user.name : voterName(user.uid)
}
