/**
 * 票夾：門票、訂房確認信、登機證的截圖，掛在行程的某一站。
 * 只存在這台裝置的 IndexedDB，不上傳、不分享給旅伴，沒網路也打得開。
 * 小圖和原圖分開放：列清單時不用把整趟的大圖都讀進來。
 */
import { computed, reactive, watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useTripListStore } from '../stores/tripList'
import { isQuotaError, keepStorage, openIdb } from '../utils/idb'
import { ticketImage } from '../utils/ticketImage'

export interface Ticket {
    id: string
    trip: string
    /** 哪個帳號放的；沒登入時沒有這欄 */
    uid?: string
    /** 掛在哪一站（Event.id） */
    event: string
    /** 放的時候那一站叫什麼，那一站被刪掉後還認得出來 */
    title: string
    /** 小圖（data URL） */
    thumb: string
    createdAt: string
}
interface File_ { id: string; type: string; data: ArrayBuffer }

const db = openIdb('easy_trip_tickets', 1, d => {
    d.createObjectStore('tickets', { keyPath: 'id' })
    d.createObjectStore('files', { keyPath: 'id' })
})
const rows = () => db.read('tickets', s => s.getAll() as IDBRequest<Ticket[]>)

export const tickets = reactive({ trip: '', uid: '', list: [] as Ticket[] })
const byEvent = computed(() => {
    const m = new Map<string, Ticket[]>()
    for (const t of tickets.list) m.set(t.event, [...(m.get(t.event) || []), t])
    return m
})
export const ticketsOf = (eventId?: string): Ticket[] => (eventId && byEvent.value.get(eventId)) || []

/** 同一台裝置換了帳號，看不到別的帳號放的。還不知道是誰（剛打開、沒網路）時先讓票打得開 */
export const canSee = (t: Pick<Ticket, 'uid'>, uid: string) => !t.uid || !uid || t.uid === uid

async function load() {
    const { trip, uid } = tickets
    const list = (await rows()).filter(t => t.trip === trip && canSee(t, uid)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    if (tickets.trip === trip && tickets.uid === uid) tickets.list = list
}

/** App.vue 呼叫一次：換行程、登入或登出時重新讀 */
export function startTickets() {
    const list = useTripListStore(), auth = useAuthStore()
    watch(() => [list.activeTripId, auth.user?.uid || ''] as const, ([trip, uid]) => {
        if (tickets.trip !== trip) tickets.list = []
        Object.assign(tickets, { trip, uid })
        load().catch(e => console.warn('[tickets] 票夾打不開', e))
    }, { immediate: true })
}

/** 放進幾張截圖；有打不開的圖或存不下時丟出看得懂的訊息，前面已經放好的會留著 */
export async function addTickets(event: { id: string; title: string }, files: Blob[]): Promise<void> {
    const { trip, uid } = tickets
    for (const f of files) {
        const img = await ticketImage(f).catch(() => { throw new Error('這張圖打不開。PDF 或其他格式，先截圖再放進來') })
        const t: Ticket = { id: crypto.randomUUID(), trip, ...(uid ? { uid } : {}), event: event.id, title: event.title, thumb: img.thumb, createdAt: new Date().toISOString() }
        const data = await img.blob.arrayBuffer()
        try {
            await db.write(['tickets', 'files'], s => {
                s('tickets').put(t)
                s('files').put({ id: t.id, type: img.blob.type, data } satisfies File_)
            })
        } catch (e) {
            console.warn('[tickets] 儲存失敗', e)
            throw new Error(isQuotaError(e) ? '這台裝置的空間不夠，清一些空間再試一次' : '票券沒有存起來。用無痕視窗的話，換成一般視窗再試一次')
        }
        if (tickets.trip === trip) tickets.list = [...tickets.list, t]
    }
    keepStorage()
}

/** 原圖；找不到時回傳 null */
export async function ticketFile(id: string): Promise<Blob | null> {
    const f = await db.read('files', s => s.get(id) as IDBRequest<File_ | undefined>)
    return f ? new Blob([f.data], { type: f.type }) : null
}

async function drop(ids: string[]) {
    if (!ids.length) return
    await db.write(['tickets', 'files'], s => ids.forEach(id => { s('tickets').delete(id); s('files').delete(id) }))
    tickets.list = tickets.list.filter(t => !ids.includes(t.id))
}
/** 這台裝置上，這趟有沒有放過票券 */
export const hasTickets = async (trip: string) => (await rows()).some(t => t.trip === trip)
export const removeTicket = (id: string) => drop([id])

/** 原本的站刪掉或重排後，改掛到另一站 */
export async function hangTicket(id: string, event: { id: string; title: string }): Promise<void> {
    const old = (await rows()).find(t => t.id === id)
    if (!old) return
    const next = { ...old, event: event.id, title: event.title }
    await db.write('tickets', s => { s('tickets').put(next) })
    tickets.list = tickets.list.map(t => t.id === id ? next : t)
}

/** 本機行程上傳、或雲端行程改回本機後 id 會換，票券要跟著走。uid 空字串是本機 */
export async function moveTickets(from: string, to: string, uid: string): Promise<void> {
    const mine = (await rows()).filter(t => t.trip === from && canSee(t, uid))
    if (!mine.length) return
    await db.write('tickets', s => mine.forEach(t => { s('tickets').put({ ...t, trip: to, ...(uid ? { uid } : {}) }) }))
    await load()
}

/** 刪除或退出行程時一起刪 */
export async function deleteTickets(trip: string, uid = ''): Promise<void> {
    await drop((await rows()).filter(t => t.trip === trip && canSee(t, uid)).map(t => t.id))
}

/** 刪除帳號時：刪掉這個帳號放的 */
export async function deleteMyTickets(uid: string): Promise<void> {
    await drop((await rows()).filter(t => t.uid === uid).map(t => t.id))
}
