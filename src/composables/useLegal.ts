/**
 * 隱私權政策、使用條款、資料來源：在 App 裡滑出來看，關掉就是原本的畫面，填到一半的東西都還在。
 * 不開新分頁：主畫面的 App 沒有分頁，會跳成瀏覽器的樣子，按回去還會在裡面再開一次 App。
 */
import { ref } from 'vue'
import type { LegalPage } from '../data/legal'

/** 正在看哪一頁；空的是沒打開 */
export const legalSheet = ref<LegalPage | ''>('')

let at: unknown
/**
 * 打開時多記一筆返回紀錄，手機的返回鍵、返回手勢就只關掉這一頁。
 * 網址沒變，不讓 router 知道，不然它會當成換頁（試用時會跳回第一個畫面）。
 */
const onPop = (e: PopStateEvent) => {
    window.removeEventListener('popstate', onPop, true)
    legalSheet.value = ''
    if (e.state?.position === at) e.stopImmediatePropagation()
}

export function openLegal(page: LegalPage) {
    if (!legalSheet.value) {
        at = history.state?.position
        history.pushState({ ...history.state, legal: true }, '')
        window.addEventListener('popstate', onPop, true)
    }
    legalSheet.value = page
}

export function closeLegal() {
    if (!legalSheet.value) return
    legalSheet.value = ''
    if (history.state?.legal) history.back()
    else window.removeEventListener('popstate', onPop, true)
}
