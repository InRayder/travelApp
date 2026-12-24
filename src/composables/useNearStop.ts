import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import { distanceKm } from '../services/tripCheck'
import { NEAR_M } from '../utils/actual'

const KEY = 'easy_trip_near_ask_v1'
const load = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }

/**
 * 走到下一站附近時提醒按「到了」。自己打開才會問定位權限，而且只在看著「今天」頁時才看位置；
 * 位置只在這台裝置上比距離，不存也不上傳。
 */
export function useNearStop(target: Ref<{ lat?: number; lng?: number } | null>, active: Ref<boolean>, onDenied: () => void) {
    const on = ref(load()), near = ref(false), here = ref<{ lat: number; lng: number } | null>(null)
    let id: number | null = null
    const supported = typeof navigator !== 'undefined' && !!navigator.geolocation
    const set = (v: boolean) => {
        on.value = v
        try { localStorage.setItem(KEY, v ? '1' : '0') } catch { /* 存不了就這次有效 */ }
    }
    const stop = () => { if (id !== null) navigator.geolocation.clearWatch(id); id = null; here.value = null }
    watch([on, active], ([o, a]) => {
        stop()
        if (!o || !a || !supported) return
        id = navigator.geolocation.watchPosition(
            // 誤差太大（例如只有基地台定位）就不算
            p => { here.value = p.coords.accuracy <= 150 ? { lat: p.coords.latitude, lng: p.coords.longitude } : null },
            e => { if (e.code === e.PERMISSION_DENIED) { stop(); set(false); onDenied() } },
            { enableHighAccuracy: true, maximumAge: 30_000, timeout: 30_000 },
        )
    }, { immediate: true })
    watch([here, target], ([h, t]) => {
        const km = h && t?.lat != null && t.lng != null ? distanceKm(h, { lat: t.lat, lng: t.lng }) : null
        near.value = km != null && km * 1000 <= NEAR_M
    }, { immediate: true })
    onBeforeUnmount(stop)
    return { on, near, supported, set }
}
