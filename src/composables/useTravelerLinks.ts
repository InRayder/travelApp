import { computed } from 'vue'
import { syncState, type MemberInfo } from '../services/cloudSync'
import { useTripListStore } from '../stores/tripList'
import { useTripStore } from '../stores/trip'
import { useAuthStore } from '../stores/auth'

/**
 * 旅伴（ID）和登入帳號的對應（members[uid].travelerId；舊資料是 members[uid].traveler 名字）。
 * 只有雲端行程、而且是目前開啟的行程才有資料。
 */
export function useTravelerLinks() {
    const tripList = useTripListStore()
    const store = useTripStore()
    const auth = useAuthStore()

    const members = computed<MemberInfo[]>(() =>
        tripList.activeTrip?.cloud && syncState.tripId === tripList.activeTrip.id ? syncState.members : [])

    /** 被兩個以上帳號認領的旅伴：分不出誰才是本人，收款帳號不能用 */
    const disputed = computed(() => {
        const seen = new Set<string>(), twice = new Set<string>()
        for (const m of members.value) if (m.traveler) (seen.has(m.traveler) ? twice : seen).add(m.traveler)
        return twice
    })

    /** 旅伴 ID → 連結的成員 */
    const byTraveler = computed(() => {
        const map: Record<string, MemberInfo> = {}
        for (const m of members.value) if (m.traveler) map[m.traveler] = m
        return map
    })

    /**
     * 我自己是哪一位旅伴（回傳旅伴 ID）：優先用連結的旅伴；還沒連結時，旅伴名單上有跟帳號同名的就用那位
     */
    const myTraveler = computed(() => {
        const me = members.value.find(m => m.uid === auth.user?.uid)
        if (me?.traveler && store.travelers.includes(me.traveler)) return me.traveler
        const name = (auth.user?.name || '').trim()
        const sameName = store.travelerList.find(t => t.name === name)?.id
        if (members.value.length && name && sameName
            && !members.value.some(m => m.uid !== auth.user?.uid && m.traveler === sameName)) return sameName
        return ''
    })

    return { members, byTraveler, disputed, myTraveler }
}
