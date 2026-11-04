/**
 * 把行程資料轉成 Vlog 用的來源（行程事件、攻略「想去」），並提供 AI 設定與旅途中判斷
 */
import { computed } from 'vue'
import { useTripStore, type Event, type VlogProject, type VlogScene, type VlogStory } from '../stores/trip'
import { useVlogStore } from '../stores/vlog'
import { dayDate, tripCenter, type BuildContext, type SceneSource } from '../services/vlogBuilder'
import type { AiConfig, GenerateOptions } from '../services/vlogAi'

export function guessCategory(text: string): Event['category'] {
    if (/餐|食|麵|咖啡|cafe|市場|燒|壽司|甜點|拉麵|居酒屋|料理/i.test(text)) return 'food'
    if (/通|商店|街|百貨|outlet|商場|購物/i.test(text)) return 'shop'
    if (/飯店|旅館|hotel|民宿|旅店/i.test(text)) return 'stay'
    if (/站|機場|電車|巴士|新幹線|港/.test(text)) return 'transport'
    return 'fun'
}

export function useVlogTrip() {
    const trip = useTripStore()
    const vlog = useVlogStore()

    /** 今天是旅程的第幾天（-1 = 還沒出發或已結束） */
    const todayIndex = computed(() => {
        if (!trip.startDate || !trip.days.length) return -1
        const start = new Date(`${trip.startDate}T00:00:00`)
        const diff = Math.floor((Date.now() - start.getTime()) / 86400000)
        return diff >= 0 && diff < trip.days.length ? diff : -1
    })
    const onTrip = computed(() => todayIndex.value >= 0)
    const eventCount = computed(() => trip.days.reduce((a, d) => a + d.events.length, 0))

    const itinerarySources = computed<SceneSource[]>(() => {
        const out: SceneSource[] = []
        trip.days.forEach((d, dayIndex) => d.events.forEach(e => {
            out.push({ id: e.id || `${dayIndex}-${e.title}`, eventId: e.id, title: e.title, time: e.time, dayIndex, category: e.category, lat: e.lat, lng: e.lng, past: onTrip.value && dayIndex < todayIndex.value })
        }))
        const funs = out.filter(s => s.category === 'fun')
        if (funs.length) funs[0].star = 'hook'
        if (funs.length > 1) funs[funs.length - 1].star = 'ending'
        return out
    })

    const guideSources = computed<SceneSource[]>(() => Object.entries(trip.attractionGuides)
        .filter(([, g]) => g.status === 'want_to_go')
        .map(([title, g]) => ({
            id: `guide-${g.id || title}`,
            title,
            time: '',
            dayIndex: Math.max(0, todayIndex.value),
            category: guessCategory(`${title} ${(g.tags || []).join(' ')}`),
            lat: g.location?.coordinates?.[0],
            lng: g.location?.coordinates?.[1],
        })))

    const aiConfig = computed<AiConfig | null>(() => {
        const s = trip.settings.aiSettings
        return s?.apiKey ? { apiKey: s.apiKey, model: s.model, enableGoogleSearch: s.enableGoogleSearch, customPrompt: s.customPrompt } : null
    })

    const fallbackCoord = computed(() => tripCenter(trip.days))

    function buildContext(story?: Partial<VlogStory>): BuildContext {
        return {
            feel: story?.feel, who: story?.who, peakId: story?.peakId, moods: story?.moods,
            gear: vlog.prefs.gear, startDate: trip.startDate, fallbackCoord: fallbackCoord.value,
        }
    }

    function generateOptions(p: Pick<VlogProject, 'style' | 'ratio' | 'length' | 'story'>): GenerateOptions {
        return {
            ...buildContext(p.story),
            style: p.style, ratio: p.ratio, length: p.length,
            gearModel: vlog.prefs.gearModel, destination: trip.title,
        }
    }

    function sceneSource(scene: VlogScene): SceneSource {
        return { id: scene.eventId || scene.id, eventId: scene.eventId, title: scene.title, time: scene.time, dayIndex: scene.dayIndex, category: scene.category, lat: scene.lat, lng: scene.lng }
    }

    /** 把 Vlog 裡新增的地點同步寫回行程（時間未定時先放 12:00） */
    function addToItinerary(dayIndex: number, item: { title: string; category: Event['category']; time?: string; lat?: number; lng?: number }): string {
        while (trip.days.length <= dayIndex) trip.addDay()
        const id = crypto.randomUUID()
        trip.addEvent(dayIndex, { id, title: item.title, location: item.title, category: item.category, time: item.time || '12:00', cost: 0, currency: trip.settings.currency, lat: item.lat, lng: item.lng })
        return id
    }

    return { trip, vlog, todayIndex, onTrip, eventCount, itinerarySources, guideSources, aiConfig, fallbackCoord, buildContext, generateOptions, sceneSource, addToItinerary, dayDate }
}
