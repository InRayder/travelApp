/**
 * 大家一起投票的伺服器那一半（api/_lib/voteHandler.js）：投票連結、不登入的人怎麼投、這一輪決定了什麼。
 * 在 App 裡投的票直接寫雲端，不經過這裡（見 ideaPool.ts）。
 */
import { getFirebase } from './firebase'
import { ideaPool, setLocalRound, type Pick, type Round } from './ideaPool'
import { notifyCompanions } from './pushReminders'

export interface VotePlace { id: string; name: string; desc: string; where: string; highlights: string[]; tips: string; image?: string; credit?: string; by?: string }
export interface VotePage {
    tripId: string
    title: string
    /** 誰請大家投的 */
    by: string
    days: number
    places: VotePlace[]
    /** left：還有幾個沒投 */
    people: { id: string; name: string; left: number }[]
    /** 已經決定要去的 */
    done: { name: string; date: string }[]
    me?: string
    picks?: Record<string, Pick>
    /** 其他人想去哪：地方 → 名字 */
    wants?: Record<string, string[]>
}

export class VoteError extends Error {
    constructor(public code: string, message: string) { super(message) }
}

async function ask<T>(init: RequestInit | undefined, query = ''): Promise<T> {
    let res: Response
    try { res = await fetch(`/api/vote${query}`, { cache: 'no-store', ...init }) } catch { throw new VoteError('offline', '連不上網路，連上後再試一次') }
    const body = await res.json().catch(() => null)
    if (!res.ok || !body) throw new VoteError(body?.error || 'internal', body?.message || '現在連不上，請再試一次')
    return body as T
}
const post = (body: object, headers: Record<string, string> = {}, keepalive = false): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), keepalive })

// ---- 不登入，從連結來的 ----
export type Who = { who: string } | { name: string }
export const openVote = (c: string, who = '') => ask<VotePage>(undefined, `?c=${encodeURIComponent(c)}${who ? `&who=${encodeURIComponent(who)}` : ''}`)
export const sendVotes = (c: string, who: Who, picks: Record<string, Pick>, leaving = false) => ask<{ me: string }>(post({ action: 'vote', c, ...who, picks }, {}, leaving))
export const sendPlace = (c: string, who: Who, place: string) => ask<{ id: string; name: string }>(post({ action: 'add', c, ...who, place }))

// ---- 登入的成員 ----
async function mine<T>(action: string, body: object = {}): Promise<T> {
    const { auth } = await getFirebase(), user = auth.currentUser
    if (!user) throw new VoteError('auth', '請先登入')
    return ask<T>(post({ action, tripId: ideaPool.tripId, ...body }, { Authorization: `Bearer ${await user.getIdToken()}` }))
}
export interface VoteLink { code: string; expiresAt: number }
/** 拿投票連結；沒有就做一個。還沒算傳出去 */
export const getVoteLink = () => mine<VoteLink>('open')
export const dropVoteLink = () => mine('close')
export const voteUrl = (code: string) => `${window.location.origin}/vote?c=${encodeURIComponent(code)}`
export const suggestPlace = (place: string) => mine<{ id: string; name: string }>('suggest', { place })
export const tookPlace = (id: string) => mine('took', { id })

/** 真的傳出去了：開始這一輪、通知有開「旅伴動態」的人、連結的期限重新算 */
export async function startRound() {
    if (!ideaPool.cloud) return setLocalRound({ at: new Date().toISOString() })
    const tripId = ideaPool.tripId
    await mine('open', { ask: true })
    notifyCompanions(tripId, 'vote')
}

/** 決定了哪幾個、哪些這次不去。last：要不要通知大家 */
export async function saveRound(r: Required<globalThis.Pick<Round, 'done' | 'closed'>>, last?: { t: 'done' | 'drop'; name?: string }) {
    if (!ideaPool.cloud) return setLocalRound({ ...r, updatedAt: new Date().toISOString() })
    const tripId = ideaPool.tripId, was = ideaPool.round
    ideaPool.round = { ...was, ...r, updatedAt: new Date().toISOString() }
    try {
        await mine('round', { ...r, last })
    } catch (e) {
        if (ideaPool.tripId === tripId) ideaPool.round = was
        throw e
    }
    if (last) notifyCompanions(tripId, 'vote')
}
