import { computed } from 'vue'
import { useTripStore } from '../stores/trip'
import { diary, diaryName } from '../services/diary'
import { actual, skippedOf } from '../services/actual'
import { tallyOf } from '../services/ideaPool'
import { buildRecap } from '../utils/recap'

/** 目前開著的行程的回顧（回顧頁與旅行護照共用） */
export function useActiveRecap() {
    const store = useTripStore()
    return computed(() => buildRecap({
        title: store.title,
        startDate: store.startDate,
        days: store.days,
        expenses: store.expenses,
        currencies: store.currencies,
        base: store.settings.currency || 'JPY',
        categories: store.categories,
        budget: store.settings.budget,
        people: Math.max(1, store.travelers.length),
        diaries: Object.values(diary.entries),
        skipped: actual.tripId === store.id ? skippedOf(actual.stops) : undefined,
        guides: store.attractionGuides,
        scoreOf: (id) => tallyOf(id),
        nameOf: (uid, fallback) => diaryName(uid, fallback),
    }))
}
