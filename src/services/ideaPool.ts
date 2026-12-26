/**
 * 想去池（P3）：旅伴對攻略「想去」按愛心、標記「一定要」、留言。
 *
 * 投票與留言不放進攻略文件，因為只能看、只能記帳的旅伴也要能投票，
 * 而且多人同時按也不會互相蓋掉：
 *   trips/{tripId}/votes/{uid}        { picks: { [guideId]: 'love' | 'must' }, updatedAt }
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
import { EXAMPLE_POOL, EXAMPLE_POOL_NAMES } from '../data/examplePool'

export type Pick = 'love' | 'must'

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
})

const SHARED_KEY = 'easy_trip_pool_shared_v1:'

/**
 * 投票、留言只在有旅伴時才出現：
 * - 雲端行程有其他成員（含已經被移出、但留下過票或留言的）
 * - 已經有任何票或留言
 * 出現過一次就記住，之後旅伴退出也不會消失。
 */
export const poolVisible = computed(() => {
    if (!ideaPool.tripId) return false
    if (sharedTrips.has(ideaPool.tripId)) return true
    const hasData = ideaPool.comments.length > 0 || Object.values(ideaPool.votes).some(p => p && Object.keys(p).length > 0)
    const hasMembers = ideaPool.cloud && syncState.tripId === ideaPool.tripId && syncState.members.length > 1
    return hasData || hasMembers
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
    } catch {
        ideaPool.votes = {}
        ideaPool.comments = []
        ideaPool.names = {}
    }
}

function saveLocal() {
    localStorage.setItem(LOCAL_KEY + ideaPool.tripId, JSON.stringify({ votes: ideaPool.votes, comments: ideaPool.comments, names: ideaPool.names }))
}

async function watchCloud(tripId: string) {
    const { db } = await getFirebase()
    const { collection, onSnapshot } = await import('firebase/firestore')
    if (ideaPool.tripId !== tripId) return
    unsubs.push(onSnapshot(collection(db, 'trips', tripId, 'votes'), snap => {
        const votes: Record<string, Record<string, Pick>> = {}
        snap.docs.forEach(d => { votes[d.id] = { ...(d.data().picks || {}) } })
        ideaPool.votes = votes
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
            loadShared(tripId)
            if (ideaPool.cloud) watchCloud(tripId).catch(e => console.warn(e))
            else loadLocal(tripId)
        },
        { immediate: true },
    )
}

/** 設定我對一篇攻略的票（null 取消） */
export async function setPick(guideId: string, pick: Pick | null) {
    if (!useTripStore().guardArchived()) return
    const mine = { ...(ideaPool.votes[ideaPool.myId] || {}) }
    if (pick) mine[guideId] = pick
    else delete mine[guideId]
    ideaPool.votes = { ...ideaPool.votes, [ideaPool.myId]: mine }
    if (!ideaPool.cloud) return saveLocal()
    const { db } = await getFirebase()
    const { doc, setDoc } = await import('firebase/firestore')
    await setDoc(doc(db, 'trips', ideaPool.tripId, 'votes', ideaPool.myId), { picks: mine, updatedAt: new Date().toISOString() })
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

export interface Tally {
    love: number
    must: number
    /** 排序用分數：一定要算 3 分、想去 1 分 */
    score: number
    mine: Pick | null
    /** 投票的人（名字），一定要的排前面 */
    voters: { id: string; name: string; pick: Pick }[]
    comments: number
}

/** 投票人的顯示名稱：雲端用綁定的旅伴名字，沒綁定用帳號名字 */
export function voterName(id: string): string {
    if (id === LOCAL_VOTER) return '我'
    const m = syncState.members.find(x => x.uid === id)
    if (!m) return ideaPool.names[id] || '旅伴'
    const store = useTripStore()
    return (m.traveler && store.travelerNames[m.traveler]) || m.name || '旅伴'
}

export function tallyOf(guideId: string, votes = ideaPool.votes, comments = ideaPool.comments, myId = ideaPool.myId): Tally {
    const voters: Tally['voters'] = []
    for (const [id, picks] of Object.entries(votes)) {
        const p = picks?.[guideId]
        if (p === 'love' || p === 'must') voters.push({ id, name: voterName(id), pick: p })
    }
    voters.sort((a, b) => (a.pick === b.pick ? 0 : a.pick === 'must' ? -1 : 1))
    const must = voters.filter(v => v.pick === 'must').length
    const love = voters.length - must
    return {
        love, must, score: must * 3 + love,
        mine: votes[myId]?.[guideId] || null,
        voters,
        comments: comments.filter(c => c.guideId === guideId).length,
    }
}

/** 攻略在想去池的代號：用攻略 id，舊資料沒有 id 時用標題 */
export const poolIdOf = (key: string, guide: Guide) => guide.id || key

/** 想去池排序：一定要＞票數＞原順序 */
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
