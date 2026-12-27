/**
 * iPhone 每天自動換桌布的網址（/api/wallpaper）：建立、換款式、中斷。
 * 一條網址看所有行程，設定一次，之後每一趟都能用。
 * 伺服器只存雜湊，完整網址只有建立當下拿得到，所以記在這台裝置。
 */
import { reactive } from 'vue'
import type { WallpaperStyle } from '../utils/wallpaper'
import { getFirebase, isCloudConfigured } from './firebase'

const KEY = 'easy_trip_wallpaper_link_v1'

export interface WallpaperLink { id: string; style: WallpaperStyle; createdAt: number; /** 上次來抓；0 是還沒抓過 */ usedAt: number }

function read(): { id: string; key: string } | null {
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return typeof v?.id === 'string' && typeof v.key === 'string' ? v : null } catch { return null }
}
export const wallpaperFeed = reactive({ mine: read(), links: [] as WallpaperLink[], loaded: false })

function keep(mine: { id: string; key: string } | null) {
    wallpaperFeed.mine = mine
    try { if (mine) localStorage.setItem(KEY, JSON.stringify(mine)); else localStorage.removeItem(KEY) } catch { /* 存不下就這次有效 */ }
}
/** 登出時清掉，下一個人不會看到上一個人的網址 */
export function forgetWallpaperLink() {
    keep(null)
    wallpaperFeed.links = []
    wallpaperFeed.loaded = false
}

async function call<T>(action: string, body: unknown = {}): Promise<T> {
    if (!isCloudConfigured) throw new Error('這個網站沒有設定雲端，不能每天自動換')
    const user = (await getFirebase()).auth.currentUser
    if (!user) throw new Error('請先在「帳號與同步」登入')
    const res = await fetch(`/api/wallpaper?action=${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new Error(data?.message || `桌布服務錯誤（${res.status}）`)
    return data as T
}

/** 這台裝置記得的網址；沒建過或在別台建的回傳空字串 */
export const wallpaperUrl = (origin = window.location.origin) => wallpaperFeed.mine ? `${origin}/api/wallpaper?key=${wallpaperFeed.mine.key}` : ''

export async function loadWallpaperLinks(): Promise<void> {
    wallpaperFeed.links = (await call<{ links: WallpaperLink[] }>('list')).links
    wallpaperFeed.loaded = true
    // 在別台裝置中斷的，這台記的也拿掉
    if (wallpaperFeed.mine && !wallpaperFeed.links.some(l => l.id === wallpaperFeed.mine!.id)) keep(null)
}

/** renew 會先讓原本的全部失效 */
export async function createWallpaperLink(o: { style: WallpaperStyle; w: number; h: number; renew?: boolean }): Promise<void> {
    keep(await call<{ id: string; key: string }>('create', { ...o, homeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }))
    await loadWallpaperLinks().catch(() => {})
}
export async function setWallpaperStyle(style: WallpaperStyle): Promise<void> {
    if (wallpaperFeed.mine) await call('update', { id: wallpaperFeed.mine.id, style })
}
export async function revokeWallpaper(): Promise<void> {
    await call('revoke')
    forgetWallpaperLink()
    wallpaperFeed.loaded = true
}
