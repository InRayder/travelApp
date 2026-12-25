<template>
  <TodaySheet :isOpen="listImportOpen" title="匯入 Google 地圖清單" data-test="list-import" @close="close">
    <template v-if="added.length">
      <p class="text-[17px] font-black" role="status" data-test="list-import-done">{{ added.length }} 個地方加進備案了</p>
      <p class="mt-1 mb-4 text-[15px] leading-relaxed text-[#55504A]">到行程頁的「行程備案」，按向上的箭頭就能排進那一天。</p>
      <button type="button" :class="BTN_MAIN" @click="close">好</button>
      <button type="button" :class="BTN_SUB" class="mt-2 w-full" data-test="list-import-undo" @click="undo"><font-awesome-icon icon="fa-solid fa-rotate-left" />復原</button>
    </template>
    <template v-else>
      <p class="mb-3 text-[15px] leading-relaxed text-[#55504A]">放進「{{ store.title || '我的行程' }}」的備案，之後再慢慢排進每一天。</p>
      <PlanImport />
    </template>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { listImportOpen } from '../../composables/useListImport'
import { CITIES } from '../../data/cities'
import { distanceKm } from '../../services/tripCheck'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import { normName } from '../../utils/experience'
import { foodLinkFor, isJapanTrip } from '../../utils/foodLink'
import type { Point } from '../../utils/stepPlan'
import TodaySheet from '../today/TodaySheet.vue'
import PlanImport from './PlanImport.vue'
import { BTN_MAIN, BTN_SUB, provideListImport, type NewPlace } from './planFlow'

/** 離任何一站這麼近，就算這趟會到的範圍 */
const NEAR_KM = 60

const store = useTripStore()
const added = ref<string[]>([])
const close = () => { listImportOpen.value = false }
watch(listImportOpen, () => { added.value = [] })
// 開著的時候換了行程，不要加到別趟
watch(() => store.id, close)

const stops = computed(() => [...store.days.flatMap(d => d.events), ...store.backups])
const hasPoint = (p: Partial<Point>): p is Point => p.lat != null && p.lng != null
const destination = computed(() => store.settings.destination)
const city = computed(() => {
  const c = CITIES.find(x => x[0] === destination.value?.city && x[1] === destination.value?.id)
  return c ? { lat: c[2], lng: c[3] } : null
})
const anchors = computed<Point[]>(() => [...(city.value ? [city.value] : []), ...stops.value.filter(e => e.category !== 'flight' && hasPoint(e)).map(e => ({ lat: e.lat!, lng: e.lng! }))])

function addPlaces(list: NewPlace[]) {
  const japan = isJapanTrip({ destId: destination.value?.id, country: destination.value?.country })
  const events = list.map((x): Event => ({
    id: crypto.randomUUID(), title: x.name, location: x.name, category: x.kind, time: '10:00', duration: 60, cost: 0, notes: x.note || '',
    ...(hasPoint(x) ? { lat: x.lat, lng: x.lng } : {}), ...(x.mapUrl ? { mapUrl: x.mapUrl } : {}),
    ...(x.kind === 'food' && japan ? { link: foodLinkFor({ japan, title: x.name }) } : {}),
  }))
  if (store.replaceStops(store.days, [...store.backups, ...events])) added.value = events.map(e => e.id!)
}
/** 只拿掉剛加的；已經排進某一天的不動 */
function undo() {
  const ids = new Set(added.value)
  store.replaceStops(store.days, store.backups.filter(b => !ids.has(b.id!)))
  close()
}

provideListImport({
  layout: { isPhone: ref(true), mode: ref('phone') } as never,
  center: computed(() => anchors.value[0] || null),
  importFromPick: ref(true),
  cityName: computed(() => destination.value?.city || '這趟'),
  country: computed(() => destination.value?.id || ''),
  setOther: () => {}, go: async () => {}, addPlaces,
  trip: {
    near: p => !anchors.value.length || anchors.value.some(a => distanceKm(a, p)! < NEAR_KM),
    // 清單的位置會差一兩公里
    has: (name, p) => stops.value.some(e => [e.title, e.location].some(n => normName(n) === normName(name)) && (!hasPoint(p) || !hasPoint(e) || distanceKm(e, p)! < 3)),
  },
})
</script>
