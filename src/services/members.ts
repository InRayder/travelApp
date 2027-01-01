/**
 * 共用行程：邀請連結、加入、成員權限、退出。
 *
 * 資料：
 * - trips/{tripId}.members[uid] = { role, canEdit, canExpense, name, photoURL, joinedAt, travelerId?, payments? }
 *   travelerId：這個帳號在行程裡是哪一位旅伴（travelers 裡的 ID），記帳時用來預設「誰付錢」。
 *   舊資料用 traveler（名字），讀取時會對應回 ID。
 * - invites/{code} = { tripId, tripTitle, canEdit, canExpense, createdBy, createdByName, createdAt, expiresAt, revoked, offline }
 * - trips/{tripId}/joins/{uid} = { code }：加入時用的邀請碼，旅伴讀不到（以前放在 members[uid].inviteCode，由 cloudSync 清掉）
 * - trips/{tripId}.joinAfter[uid]：擁有者移除他或改他權限的時間，在這之前產生的邀請他不能再用
 * 加入後（讀得到最新旅伴名單）再請對方選「我是哪一位旅伴」，見 askTraveler／TravelerPickModal。
 *
 * 邀請碼就是 invites 的文件 id（Firestore 自動產生的 20 碼亂數），拿到連結的人登入後才能加入。
 * 加入時自己把自己寫進 trips/{tripId}，firestore.rules 會比對邀請內容（權限、期限、是否作廢）。
 * 全部在瀏覽器端完成，不需要 Cloud Functions（免費方案可用）。
 */
import { leaveTrashed, trashedPhotos } from './aiProxy'
import type { DocumentData } from 'firebase/firestore'
import { revokeTripFeeds } from './calendarFeed'
import { getFirebase } from './firebase'
import { notifyCompanions } from './pushReminders'
import { reactive } from 'vue'
import { dropSyncRecord, getCloudUser, nameOwner, syncActiveTrip, watchCloudTrips } from './cloudSync'
import { useTripListStore } from '../stores/tripList'
import { useTripStore } from '../stores/trip'
import { deleteJournal, journalId } from './journal'
import { deleteActual } from './actual'
import { deleteRefunds } from './refunds'
import { deleteMyLists } from './myLists'
import { dropTripPages } from './bookPages'
import { deleteTickets } from './tickets'
import { INVITE_PARAM } from './inviteLink'
import { isLegacyTravelers, newTravelerId } from '../utils/travelers'

export interface InviteInfo {
    code: string
    tripId: string
    tripTitle: string
    canEdit: boolean
    canExpense: boolean
    createdBy: string
    createdByName: string
    createdAt: string
    expiresAt: number
    revoked: boolean
    /** 不登入也能拿離線版（api/offline.js）。舊的邀請沒有這個欄位，不給 */
    offline?: boolean
}

/** 剛加入、要請對方選旅伴的行程（TravelerPickModal 顯示用） */
export const travelerPrompt = reactive({ tripId: '' })
export function askTraveler(tripId: string) {
    travelerPrompt.tripId = tripId
}

/** 加入時選的旅伴：認領既有的名字，或用新名字加進旅伴名單 */
export interface TravelerChoice {
    name: string
    isNew: boolean
}

const DAY_MS = 24 * 60 * 60 * 1000

function requireUser() {
    const user = getCloudUser()
    if (!user) throw new Error('請先登入')
    return user
}

function toInvite(code: string, d: DocumentData): InviteInfo {
    const exp = d.expiresAt
    return {
        code,
        tripId: d.tripId,
        tripTitle: d.tripTitle || '未命名行程',
        canEdit: d.canEdit === true,
        canExpense: d.canExpense === true,
        createdBy: d.createdBy,
        createdByName: d.createdByName || '',
        createdAt: d.createdAt || '',
        expiresAt: typeof exp?.toMillis === 'function' ? exp.toMillis() : typeof exp?.seconds === 'number' ? exp.seconds * 1000 : Number(exp) || 0,
        revoked: d.revoked === true,
        offline: d.offline === true
    }
}

/** openExternalBrowser 是 LINE 認得的參數：用手機的瀏覽器開。LINE 裡面不能用 Google 登入，離線版存在裡面之後也找不到 */
export function inviteLink(code: string): string {
    const base = typeof window !== 'undefined' ? window.location.origin + window.location.pathname : ''
    return `${base}?${INVITE_PARAM}=${encodeURIComponent(code)}&openExternalBrowser=1`
}

export function inviteState(inv: InviteInfo, now = Date.now()): 'ok' | 'revoked' | 'expired' {
    if (inv.revoked) return 'revoked'
    if (inv.expiresAt <= now) return 'expired'
    return 'ok'
}

/** 擁有者建立邀請連結 */
export async function createInvite(tripId: string, opts: { canEdit: boolean; canExpense: boolean; days: number; offline?: boolean }): Promise<InviteInfo> {
    const user = requireUser()
    const meta = useTripListStore().trips.find(t => t.id === tripId)
    if (!meta?.cloud || meta.role !== 'owner') throw new Error('只有行程擁有者可以邀請旅伴')
    if (meta.archivedAt) throw new Error('這趟已經封存，要先解除封存才能邀請旅伴')
    const { db } = await getFirebase()
    const { doc, collection, setDoc, Timestamp } = await import('firebase/firestore')
    const ref = doc(collection(db, 'invites'))
    const data = {
        tripId,
        tripTitle: meta.title,
        canEdit: opts.canEdit,
        canExpense: opts.canExpense,
        createdBy: user.uid,
        createdByName: user.name,
        createdAt: new Date().toISOString(),
        expiresAt: Timestamp.fromMillis(Date.now() + opts.days * DAY_MS),
        revoked: false,
        offline: opts.offline === true
    }
    await setDoc(ref, data)
    void nameOwner(tripId, true)
    return toInvite(ref.id, data)
}

/** 這個行程我建立過的邀請（新的在前） */
export async function listInvites(tripId: string): Promise<InviteInfo[]> {
    const user = requireUser()
    const { db } = await getFirebase()
    const { collection, query, where, getDocs } = await import('firebase/firestore')
    const snap = await getDocs(query(collection(db, 'invites'), where('createdBy', '==', user.uid), where('tripId', '==', tripId)))
    return snap.docs.map(d => toInvite(d.id, d.data())).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** 作廢邀請：直接刪掉，連結就不能再用（已加入的成員不受影響） */
export async function revokeInvite(code: string) {
    requireUser()
    const { db } = await getFirebase()
    const { doc, deleteDoc } = await import('firebase/firestore')
    await deleteDoc(doc(db, 'invites', code))
}

/** 讀邀請內容（加入前顯示行程名稱與權限） */
export async function fetchInvite(code: string): Promise<InviteInfo | null> {
    requireUser()
    const { db } = await getFirebase()
    const { doc, getDoc } = await import('firebase/firestore')
    const snap = await getDoc(doc(db, 'invites', code))
    return snap.exists() ? toInvite(code, snap.data() as DocumentData) : null
}

/** 用邀請加入行程；已經是成員就直接打開。回傳行程 id */
/** 讀得到行程主文件就代表已經是成員（行程清單可能還沒載入） */
async function alreadyMember(tripId: string): Promise<boolean> {
    try {
        const { db } = await getFirebase()
        const { doc, getDoc } = await import('firebase/firestore')
        return (await getDoc(doc(db, 'trips', tripId))).exists()
    } catch {
        return false
    }
}

/** 是否已經在這個行程裡（擁有者掃自己的 QR Code、或之前加入過） */
export async function isAlreadyIn(inv: InviteInfo): Promise<boolean> {
    const user = getCloudUser()
    if (!user) return false
    if (inv.createdBy === user.uid) return true
    if (useTripListStore().trips.some(t => t.id === inv.tripId && t.cloud)) return true
    return alreadyMember(inv.tripId)
}

export async function joinTrip(code: string, traveler?: TravelerChoice | null): Promise<string> {
    const user = requireUser()
    const inv = await fetchInvite(code)
    if (!inv) throw new Error('找不到這個邀請，可能已被刪除')
    const list = useTripListStore()
    const existing = list.trips.find(t => t.id === inv.tripId && t.cloud) || await alreadyMember(inv.tripId)
    if (!existing) {
        const state = inviteState(inv)
        if (state === 'revoked') throw new Error('這個邀請連結已經作廢，請向行程擁有者索取新的連結')
        if (state === 'expired') throw new Error('這個邀請連結已經過期，請向行程擁有者索取新的連結')
        const { db } = await getFirebase()
        const { doc, writeBatch, arrayUnion } = await import('firebase/firestore')
        const name = traveler?.name.trim() || ''
        const entry: Record<string, unknown> = {
            role: 'member',
            canEdit: inv.canEdit,
            canExpense: inv.canExpense,
            name: user.name,
            photoURL: user.photoURL,
            joinedAt: new Date().toISOString()
        }
        if (name) entry.traveler = name
        const update: Record<string, unknown> = {
            memberIds: arrayUnion(user.uid),
            [`members.${user.uid}`]: entry
        }
        // 新旅伴：把自己的名字加到旅伴名單最後（規則只允許在最後加這一個名字）
        if (name && traveler?.isNew) update.travelers = arrayUnion(name)
        const batch = writeBatch(db)
        batch.set(doc(db, 'trips', inv.tripId, 'joins', user.uid), { code })
        batch.update(doc(db, 'trips', inv.tripId), update)
        try {
            await batch.commit()
        } catch (e: any) {
            if (e?.code === 'permission-denied') throw new Error('這個邀請連結不能用了，或行程已經封存，請問問行程擁有者')
            throw e
        }
        notifyCompanions(inv.tripId, 'join')
        await watchCloudTrips()
    }
    list.setActiveTrip(inv.tripId)
    const store = useTripStore()
    if (store.id !== inv.tripId) store.loadData(inv.tripId)
    await syncActiveTrip()
    return inv.tripId
}

/**
 * 設定某個帳號是哪一位旅伴。成員只能改自己的；擁有者可以改每個人的。
 * travelerId 為空字串表示取消連結；newName 有值時新增一位旅伴並連結。
 * 舊資料（旅伴記名字）的行程照舊格式寫，等擁有者打開時一起轉成 ID。
 */
export async function setMemberTraveler(tripId: string, uid: string, choice: { travelerId?: string; newName?: string }) {
    requireUser()
    const { db } = await getFirebase()
    const { doc, updateDoc, arrayUnion, deleteField } = await import('firebase/firestore')
    const store = useTripStore()
    const legacy = isLegacyTravelers(store.travelerNames)
    const newName = (choice.newName || '').trim()
    const update: Record<string, unknown> = {}
    if (newName) {
        if (legacy) {
            update[`members.${uid}.traveler`] = newName
            update.travelers = arrayUnion(newName)
        } else {
            const id = newTravelerId(store.travelers)
            update.travelers = arrayUnion(id)
            update[`travelerNames.${id}`] = newName
            update[`members.${uid}.travelerId`] = id
            update[`members.${uid}.traveler`] = deleteField()
        }
    } else if (choice.travelerId) {
        if (legacy) update[`members.${uid}.traveler`] = choice.travelerId
        else {
            update[`members.${uid}.travelerId`] = choice.travelerId
            update[`members.${uid}.traveler`] = deleteField()
        }
    } else {
        update[`members.${uid}.travelerId`] = deleteField()
        update[`members.${uid}.traveler`] = deleteField()
    }
    await updateDoc(doc(db, 'trips', tripId), update)
}

/** 擁有者修改成員權限 */
export async function updateMemberPerms(tripId: string, uid: string, perms: { canEdit: boolean; canExpense: boolean }) {
    requireUser()
    const { db } = await getFirebase()
    const { doc, updateDoc } = await import('firebase/firestore')
    await updateDoc(doc(db, 'trips', tripId), {
        [`members.${uid}.canEdit`]: perms.canEdit,
        [`members.${uid}.canExpense`]: perms.canExpense,
        // 不能退出後用舊邀請加回原本的權限
        [`joinAfter.${uid}`]: new Date().toISOString()
    })
}

/** 擁有者移除成員；他之前拿到的邀請連結也不能再用（其他人不受影響） */
export async function removeMember(tripId: string, uid: string) {
    await dropMember(tripId, uid, { [`joinAfter.${uid}`]: new Date().toISOString() })
}

async function dropMember(tripId: string, uid: string, extra: Record<string, unknown> = {}) {
    requireUser()
    const { db } = await getFirebase()
    const { doc, updateDoc, arrayRemove, deleteField } = await import('firebase/firestore')
    await updateDoc(doc(db, 'trips', tripId), {
        memberIds: arrayRemove(uid),
        [`members.${uid}`]: deleteField(),
        ...extra
    })
}

/** 成員自己退出行程（擁有者不能退出，只能刪除行程） */
export async function leaveTrip(tripId: string) {
    const user = requireUser()
    const list = useTripListStore()
    const meta = list.trips.find(t => t.id === tripId)
    if (meta?.role === 'owner') throw new Error('擁有者不能退出自己的行程')
    await dropMember(tripId, user.uid)
    const store = useTripStore()
    list.deleteTrip(tripId)
    dropSyncRecord(tripId)
    void deleteJournal(journalId(tripId, user.uid)).catch(e => console.warn('[journal] 手札沒有刪掉', e))
    void deleteActual(tripId, user.uid).catch(e => console.warn('[actual] 實際紀錄沒有刪掉', e))
    void deleteMyLists(tripId, user.uid).catch(e => console.warn('[lists] 我的清單沒有刪掉', e))
    void deleteRefunds(tripId, user.uid).catch(e => console.warn('[refunds] 退稅進度沒有刪掉', e))
    void deleteTickets(tripId, user.uid).catch(e => console.warn('[tickets] 票券沒有刪掉', e))
    void dropTripPages(tripId).catch(e => console.warn('[booklet] 口袋書的頁沒有刪掉', e))
    void revokeTripFeeds(tripId).catch(e => console.warn('[calendar] 行事曆網址沒有中斷', e))
    if (store.id !== list.activeTripId) store.loadData(list.activeTripId)
    await syncActiveTrip()
}

/** 我在別人行程裡自己寫的：日記和照片、攻略投票和留言、分享的頁面。退出後就刪不到了，要先刪 */
async function eraseMineIn(tripId: string, uid: string) {
    const { db } = await getFirebase()
    const { collection, deleteDoc, doc, getDocs, query, where } = await import('firebase/firestore')
    const { eraseMyDiary } = await import('./diary')
    await eraseMyDiary(tripId, uid)
    for (const sub of ['comments', 'pages', 'pageCode']) {
        const mine = await getDocs(query(collection(db, 'trips', tripId, sub), where('uid', '==', uid)))
        await Promise.all(mine.docs.map(d => deleteDoc(d.ref)))
    }
    await deleteDoc(doc(db, 'trips', tripId, 'votes', uid))
}

/** 刪除帳號前：退出所有「別人的」行程。erase：連我在裡面寫的日記、照片、投票、留言也刪掉 */
export async function leaveAllSharedTrips(erase = false): Promise<number> {
    const user = requireUser()
    // 別人放在回收桶裡的先處理：中間被還原的話，下面還找得到
    if (erase) await (await import('./diary')).deleteMyPhotos(await trashedPhotos())
    await leaveTrashed(erase)
    const { db } = await getFirebase()
    const { collection, query, where, getDocs } = await import('firebase/firestore')
    const snap = await getDocs(query(collection(db, 'trips'), where('memberIds', 'array-contains', user.uid)))
    const shared = snap.docs.filter(d => d.data().ownerId !== user.uid).map(d => d.id)
    // 全部刪完才開始退出：中間失敗的話還是成員，可以再試一次
    if (erase) for (const id of shared) await eraseMineIn(id, user.uid)
    for (const id of shared) await dropMember(id, user.uid)
    return shared.length
}

/**
 * 共用行程的成員改自己旅伴的名字：只改 travelerNames 裡自己那一位（記帳都記 ID，不用動）。
 * 規則只允許改自己綁定的那一位。
 */
export async function renameMyTraveler(tripId: string, travelerId: string, newName: string) {
    const user = requireUser()
    const { db } = await getFirebase()
    const { doc, updateDoc } = await import('firebase/firestore')
    await updateDoc(doc(db, 'trips', tripId), {
        [`travelerNames.${travelerId}`]: newName.trim(),
        [`members.${user.uid}.travelerId`]: travelerId
    })
}
