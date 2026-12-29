<template>
  <!-- 約集合：在哪、幾點，按了旅伴就收到通知 -->
  <TodaySheet :isOpen="meetSheet.open" :title="old ? '改時間或地點' : '約集合'" scope="all" data-test="meet-sheet" @close="close">
    <label class="block text-sm font-bold" for="meet-place">在哪裡</label>
    <div v-if="places.length" class="mt-1.5 flex flex-wrap gap-2">
      <button v-for="p in places" :key="p.place" type="button" class="min-h-11 px-3.5 py-1.5 rounded-2xl text-left font-bold text-[15px]" :class="place === p.place ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]'" :aria-pressed="place === p.place" data-test="meet-place-pick" @click="place = p.place">{{ p.place }}</button>
    </div>
    <input id="meet-place" v-model="place" maxlength="60" class="mt-2 w-full h-12 px-4 rounded-2xl border border-[#D8CFBA] bg-white text-base" placeholder="寫清楚一點，例如 一樓鋼彈前面" data-test="meet-place-input" />

    <div class="mt-4 text-sm font-bold">幾點</div>
    <div class="mt-1.5 grid grid-cols-4 gap-2">
      <button v-for="t in times" :key="t" type="button" class="h-12 rounded-2xl font-bold tabular-nums" :class="time === t ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]'" :aria-pressed="time === t" data-test="meet-time-pick" @click="time = t">{{ t }}</button>
    </div>
    <div class="mt-2 flex items-center gap-3">
      <input v-model="time" type="time" class="h-12 px-3 rounded-2xl border border-[#D8CFBA] bg-white text-base tabular-nums" aria-label="自己選時間" data-test="meet-time" />
      <span class="text-sm text-[#6E695F]" data-test="meet-in">{{ hint }}</span>
    </div>

    <p v-if="error" class="mt-3 text-sm font-bold text-[#B5473A]" role="alert" data-test="meet-error">{{ error }}</p>
    <button type="button" class="mt-4 w-full h-14 rounded-2xl bg-[#E6B422] font-black text-[17px] flex items-center justify-center gap-2 disabled:opacity-60" :disabled="busy" data-test="meet-save" @click="save">
      <font-awesome-icon :icon="busy ? 'fa-solid fa-spinner' : 'fa-solid fa-bell'" :spin="busy" />{{ busy ? '送出中…' : old ? '改好，通知旅伴' : '約好，通知旅伴' }}
    </button>
    <p class="mt-3 text-[13px] leading-relaxed text-[#6E695F]">{{ meet.demo ? '這是範例行程，不會真的通知。' : '有開「旅途提醒」的旅伴會收到通知，沒開的打開 App 也看得到。' }}</p>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { activeMeet, meet, meetSheet, setMeet } from '../../services/meet'
import { useTripStore } from '../../stores/trip'
import { hm } from '../../utils/actual'
import { isRoughPoint } from '../../utils/gmapsPoint'
import { atOf, timeChoices, whenText } from '../../utils/meet'
import { dayIsoDate, nowMinutes, tonightStay } from '../../utils/today'
import { parseTime } from '../../utils/time'
import TodaySheet from '../today/TodaySheet.vue'

const store = useTripStore(), router = useRouter()
const place = ref(''), time = ref(''), error = ref(''), busy = ref(false)
const now = ref(new Date()), times = ref<string[]>([])
const old = ref(false)
let timer: ReturnType<typeof setInterval> | undefined

/** 今天接下來的三站、今晚住的，點一下就填好，位置也一起帶 */
const places = computed(() => {
  const day = store.days[meetSheet.day]
  if (!day) return []
  const from = nowMinutes(now.value) - 60, stay = tonightStay(store.days, dayIsoDate(store.startDate, meetSheet.day))
  const stops = [...day.events].filter(e => e.category !== 'flight' && e !== stay).sort((a, b) => a.time.localeCompare(b.time))
  const coming = stops.filter(e => e.time && parseTime(e.time) >= from)
  const list = [...(coming.length ? coming : stops.slice(-2)).slice(0, 3), ...(stay ? [stay] : [])]
  return list.map(e => ({ place: e.title.slice(0, 60), ...(e.lat != null && e.lng != null && !isRoughPoint(e) ? { lat: e.lat, lng: e.lng } : {}) }))
    .filter((p, i, all) => all.findIndex(x => x.place === p.place) === i)
})
const at = computed(() => atOf(time.value, now.value))
const hint = computed(() => {
  if (Number.isNaN(at.value)) return ''
  const min = Math.ceil((at.value - +now.value) / 60_000)
  if (min > 12 * 60) return whenText(at.value, now.value)
  return min < 60 ? `${min} 分鐘後` : `${Math.floor(min / 60)} 小時${min % 60 ? ` ${min % 60} 分` : ''}後`
})

watch(() => meetSheet.open, open => {
  clearInterval(timer)
  if (!open) return
  now.value = new Date()
  timer = setInterval(() => { now.value = new Date() }, 20_000)
  const m = activeMeet(now.value)
  old.value = !!m
  times.value = timeChoices(now.value)
  place.value = m?.place || ''
  time.value = m && m.at > +now.value ? hm(new Date(m.at)) : times.value[1]
  error.value = ''
  busy.value = false
}, { immediate: true })
onBeforeUnmount(() => clearInterval(timer))
const close = () => { meetSheet.open = false }

async function save() {
  const name = place.value.trim()
  if (!name) { error.value = '先寫在哪裡集合'; return }
  // 畫面放了一陣子，時間以按下去的這一刻算
  now.value = new Date()
  if (Number.isNaN(at.value)) { error.value = '選一個時間'; return }
  busy.value = true
  error.value = ''
  try {
    const m = meet.main, spot = places.value.find(p => p.place === name) || (m?.place === name ? { lat: m.lat, lng: m.lng } : {})
    await setMeet({ ...spot, place: name, at: at.value })
    close()
    if (router.currentRoute.value.path !== '/today') void router.push('/today')
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
</script>
