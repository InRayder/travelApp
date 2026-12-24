import { computed, ref, watch } from 'vue'
import { hasJournal, seenMaterials } from '../services/journal'
import { useJournalMaterials } from './useJournalMaterials'
import { useTripStore } from '../stores/trip'

/** 這一趟有沒有手札、多了幾樣還沒看過的素材（今天頁的便當格、旅程回顧的入口共用） */
export function useJournalStatus() {
    const store = useTripStore()
    const { keys } = useJournalMaterials()
    const has = ref(false)
    const seen = ref(new Set<string>())
    watch(() => store.id, async id => {
        has.value = false
        seen.value = seenMaterials(id)
        // 打不開（例如無痕視窗）就當作還沒有，點進去會說明原因
        const got = await hasJournal(id).catch(() => false)
        if (store.id === id) has.value = got
    }, { immediate: true })
    const fresh = computed(() => keys.value.filter(k => !seen.value.has(k)).length)
    return { has, fresh }
}
