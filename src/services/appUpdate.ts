import { reactive } from 'vue'
import type { Router } from 'vue-router'

/**
 * App 更新。新版由 service worker 在背景下載，載好就換上，但開著的畫面還是舊的：
 * 這裡負責發現「畫面是舊的」並提示，由使用者決定什麼時候換，不會自己重新載入蓋掉正在填的東西。
 * 換上新版後舊檔就刪了，舊畫面打開還沒下載過的頁面會失敗，這時直接用新版打開那一頁。
 */
export const appUpdate = reactive({ ready: false, hidden: false })

/** 切回 App 時檢查新版，最快隔這麼久一次 */
const CHECK_GAP_MS = 60_000
/** 一直開著沒切走（例如電腦的分頁）也會檢查 */
const OPEN_CHECK_MS = 30 * 60_000

const MAIN_SCRIPT = 'script[type="module"][src*="/assets/index-"]'

/** 首頁指到的主程式跟這個畫面的不一樣，就是畫面舊了。看不懂的回應不算 */
export function isOldPage(html: string, running: string | null | undefined): boolean {
  return !!running && /\/assets\/index-[\w-]+\.js/.test(html) && !html.includes(running)
}

/** 拿 service worker 手上的首頁來比；沒有 service worker 時重新整理本來就是新的，不用提示 */
export async function checkOld(): Promise<boolean> {
  if (appUpdate.ready) return true
  if (!navigator.serviceWorker?.controller) return false
  try {
    const res = await fetch('/index.html')
    if (res.ok && isOldPage(await res.text(), document.querySelector(MAIN_SCRIPT)?.getAttribute('src'))) appUpdate.ready = true
  } catch { /* 沒網路：下次再看 */ }
  return appUpdate.ready
}

export const applyUpdate = () => location.reload()
/** 先不換：這次收起來，下次切回 App 再提醒 */
export const laterUpdate = () => { appUpdate.hidden = true }

export function startAppUpdate(router: Router, open: (path: string) => void = path => location.assign(path)) {
  if (!('serviceWorker' in navigator)) return
  const sw = navigator.serviceWorker

  let last = Date.now() // 打開時瀏覽器已經檢查過一次
  const look = async () => {
    if (Date.now() - last < CHECK_GAP_MS) return
    last = Date.now()
    try { await (await sw.getRegistration())?.update() } catch { /* 沒網路 */ }
  }

  sw.addEventListener('controllerchange', () => { void checkOld() })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    appUpdate.hidden = false
    void checkOld()
    void look()
  })
  setInterval(() => { if (document.visibilityState === 'visible') void look() }, OPEN_CHECK_MS)

  // 頁面的程式拿不到：確定是因為換了新版，才用新版打開要去的那一頁
  router.onError((_e, to) => { void checkOld().then(old => { if (old) open(to.fullPath) }) })
  // 其他用到才下載的東西（面板、圖）拿不到：把提示叫出來
  window.addEventListener('vite:preloadError', () => { void checkOld().then(old => { if (old) appUpdate.hidden = false }) })
}
