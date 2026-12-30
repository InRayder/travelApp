/**
 * 「大家的／我的」：現在改的東西會不會動到旅伴。全 App 都用這一份，新的編輯畫面也一樣。
 * - all  大家的（實心）：改了旅伴那邊也會變
 * - seen 我的，大家看得到（空心）：只有自己能改
 * - me   我的（空心）：旅伴看不到
 * 有其他人登入加入這趟才顯示；只在旅伴名單上的名字看不到行程，不算。範例行程有示範旅伴，也顯示。
 */
import { computed, ref, watch } from 'vue'
import { syncState } from '../services/cloudSync'
import { ideaPool } from '../services/ideaPool'
import { useTripListStore } from '../stores/tripList'
import { useAuthStore } from '../stores/auth'

export type Scope = 'all' | 'seen' | 'me'

export const SCOPES: Record<Scope, { name: string; icon: string; box: string; what: string; eg: string }> = {
    all: { name: '大家的', icon: 'fa-solid fa-user-group', box: 'bg-[#3E5124] text-white border-[#3E5124]', what: '你改了，旅伴那邊也會變。', eg: '行程、「大家的」清單、攻略、記帳、預算、周遊券' },
    seen: { name: '我的，大家看得到', icon: 'fa-solid fa-eye', box: 'bg-white text-[#2F5785] border-[#2F5785]', what: '只有你能改，旅伴看得到。', eg: '一分鐘日記、投票、留言、收款帳號' },
    me: { name: '我的', icon: 'fa-solid fa-lock', box: 'bg-white text-[#6B4F00] border-[#B08D2E]', what: '旅伴看不到，怎麼改都不影響別人。', eg: '「我的」清單、手札、票券截圖、信用卡、圖鑑、「到了」紀錄' }
}

/** 整頁都是同一種的頁面：標示放在頁首 */
export const PAGE_SCOPE: Record<string, Scope> = {
    '/accounting': 'all', '/checklist': 'all', '/conversation': 'me', '/booklet': 'me', '/passport': 'me', '/wardrobe': 'me', '/pages': 'me'
}

/** 正在看哪一個標示的說明；空的是沒打開 */
export const scopeSheet = ref<Scope | ''>('')

/** 這趟其他登入加入的人；沒有就是空的 */
export const companions = computed<string[]>(() => {
    const trip = useTripListStore().activeTrip
    if (!trip) return []
    if (trip.cloud) return syncState.tripId === trip.id ? syncState.members.filter(m => m.uid !== useAuthStore().user?.uid).map(m => m.name || '旅伴') : []
    return ideaPool.tripId === trip.id ? Object.values(ideaPool.names) : []
})
export const scopeVisible = computed(() => companions.value.length > 0)
/** 「小美、阿凱」；三個人以上寫「小美等 3 人」 */
export const companionText = computed(() => companions.value.length > 2 ? `${companions.value[0]}等 ${companions.value.length} 人` : companions.value.join('、'))

/** 儲存前說一聲這次會動到誰 */
export const saveText = (kind: Scope) => ({ all: `存了，${companionText.value}那邊也會跟著變`, seen: `${companionText.value}看得到`, me: '旅伴看不到' })[kind]
/** 刪大家的東西：接在確認文字後面 */
export const alsoGone = () => scopeVisible.value ? `\n${companionText.value}那邊也會一起刪掉。` : ''

const TOLD = 'scope_told'
/** 第一次有人加入這趟時說一聲，每趟只說一次。範例行程不說 */
export function startScope(tell: (text: string) => void) {
    watch(() => useTripListStore().activeTrip?.cloud && scopeVisible.value ? syncState.tripId : '', id => {
        if (!id) return
        let told: string[] = []
        try { told = JSON.parse(localStorage.getItem(TOLD) || '[]') } catch { /* 壞掉就當沒說過 */ }
        if (told.includes(id)) return
        try { localStorage.setItem(TOLD, JSON.stringify([...told, id])) } catch { return }
        tell(`${companionText.value}也在這趟。標「大家的」改了，旅伴那邊也會變；標「我的」只有你自己的會變。`)
    }, { immediate: true })
}
