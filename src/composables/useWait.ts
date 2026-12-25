import { computed, ref } from 'vue'

/**
 * 要等伺服器回應、這段時間不該再點其他東西的操作（上傳、加入行程、刪除…）。
 * 畫面由 App 裡的 WaitOverlay 顯示，元件只要用 withWait 把等待的那一段包起來。
 * 可以邊等邊看的（問 AI、排行程的進度卡片）不要用這個。
 */
export interface WaitJob { id: number; title: string; note: string; /** 本來就要等比較久（例如問 AI），不要說是網路慢 */ long: boolean }

const jobs = ref<WaitJob[]>([])
let seq = 0

/** 現在要顯示的那一件（同時有好幾件時，顯示最後開始的） */
export const currentWait = computed<WaitJob | null>(() => jobs.value[jobs.value.length - 1] || null)

/** 開始等，回傳「等完了」；重複呼叫也沒關係 */
export function startWait(title: string, note = '', long = false): () => void {
    const id = ++seq
    jobs.value.push({ id, title, note, long })
    return () => { jobs.value = jobs.value.filter(j => j.id !== id) }
}

/** 使用者選擇不等了：只收起畫面，事情照樣在背景做完 */
export function leaveWait() { jobs.value = [] }

/** 擋住畫面直到 fn 做完；失敗時先收起再丟出錯誤，後面的錯誤訊息才看得到 */
export async function withWait<T>(title: string, fn: () => Promise<T>, note = '', long = false): Promise<T> {
    const done = startWait(title, note, long)
    try { return await fn() } finally { done() }
}
