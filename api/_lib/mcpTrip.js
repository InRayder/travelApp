/** 連接器的工具（mcpTools.js、mcpLists.js）共用：認行程、檢查能不能改、存成等使用者看的修改 */
import { z } from 'zod'
import { tripFromDocs } from './pushCore.js'
import { saveProposal } from './proposals.js'

/** 要講給 AI 聽的錯誤，讓它自己修正或轉告使用者 */
export class ToolError extends Error {}

export const tripIdArg = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/)
export const source = z.string().max(500).regex(/^https:\/\/[^\s/]+\.[^\s]+$/)

export const round6 = (n) => n === undefined ? n : Math.round(n * 1e6) / 1e6
/** 沒給的不放（Firestore 不收 undefined） */
export const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))

/** 封存的行程誰都不能改 */
export const canEdit = (main, uid) => !main.archivedAt && (main.ownerId === uid || (!!main.memberIds?.includes(uid) && main.members?.[uid]?.canEdit === true))

export function mustEdit(main, uid) {
    if (main.archivedAt) throw new ToolError('這趟已經封存，只能看。要改的話，請行程的擁有者先到 App 解除封存。')
    if (!canEdit(main, uid)) throw new ToolError('使用者在這趟只能檢視，不能改行程。')
}

export async function memberTrip(db, tripId, uid) {
    const main = (await db.doc(`trips/${tripId}`).get()).data()
    if (!main?.memberIds?.includes(uid) || main.trashed) throw new ToolError('找不到這趟行程。先用 list_trips 看有哪些。')
    const days = await db.collection(`trips/${tripId}/days`).get()
    return { main, trip: tripFromDocs(main, days.docs.map(d => d.data())) }
}

/** 放進等使用者看的清單，回傳看的網址 */
export async function saveChanges({ db, grant, origin, now }, { tripId, title, reason, changes, newTrip, replaces }) {
    const id = await saveProposal(db, { uid: grant.uid, grantId: grant.id, app: grant.kind, tripId, title, reason, changes, ...(newTrip ? { newTrip } : {}) }, now, replaces)
    if (!id) throw new ToolError('已經有很多修改等使用者看了。請他先打開 Easy Trip 處理。')
    return `${origin}/connect?p=${id}`
}
