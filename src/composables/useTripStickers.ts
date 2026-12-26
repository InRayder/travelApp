import { computed, ref, watch } from 'vue'
import { collection, exampleFacts, EXAMPLE_TODAY, regionData } from '../services/collection'
import { useTripListStore } from '../stores/tripList'
import { useTripStore } from '../stores/trip'
import { buildCollection, type Sticker } from '../utils/collection'

/** 收集到的貼紙：這一趟第一次拿到的，和其他趟的（每種類型只列擺在外面那張）（手札、旅程回顧共用）。範例行程用示範的 */
export function useTripStickers() {
    const store = useTripStore(), list = useTripListStore()
    const isExample = ref(false), sample = ref<Sticker[]>([])
    watch(() => store.id, async id => {
        isExample.value = !!id && list.isPristineExample(id)
        if (!isExample.value || sample.value.length) return
        const facts = await exampleFacts()
        sample.value = buildCollection(facts, { today: EXAMPLE_TODAY, regions: regionData.value }).stickers
    }, { immediate: true })
    const ofTrip = computed(() => (isExample.value ? sample.value : collection.value.stickers.filter(s => s.tripId === store.id)))
    const all = computed(() => (isExample.value ? sample.value : [...ofTrip.value, ...collection.value.shown.filter(s => s.tripId !== store.id)]))
    return { ofTrip, all, isExample }
}
