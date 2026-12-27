<template>
  <!-- 床頭鐘：睡前看明天幾點出門，半夜只剩暗紅色的時間，早上倒數到第一班車 -->
  <Teleport to="body">
    <div ref="root" class="bed" :class="`is-${look}`" :style="{ zIndex }" role="dialog" aria-modal="true" aria-label="床頭鐘" tabindex="-1" :data-scene="look" data-test="bedside" @click="wake" @keydown.esc="emit('close')">
      <div class="bed-floor"></div>
      <svg class="bed-room ap-scene" :class="{ 'ap-rest': look === 'deep' }" viewBox="0 0 600 490" aria-hidden="true" v-html="room"></svg>

      <div class="bed-text" :style="{ transform: `translate(${shift.x}px, ${shift.y}px)` }">
        <p v-if="look !== 'deep'" class="bed-date">{{ dateLine }}</p>
        <p class="bed-time" data-test="bedside-time">{{ clock }}</p>
        <div v-if="look !== 'deep'" class="bed-next" data-test="bedside-next">
          <template v-if="plan.event">
            <small>{{ plan.leaveIn === null ? plan.when : leaveText(plan.leaveIn) }}</small>
            <p v-if="ride">{{ time(plan.leaveAt) }} {{ ride }}</p>
            <p>{{ time(plan.event.time) }} {{ plan.event.title }}</p>
          </template>
          <p v-else>{{ plan.dayIndex < 0 ? '明天沒有行程，好好睡' : '明天還沒排行程，睡飽一點' }}</p>
          <small v-if="weatherText">{{ weatherText }}</small>
        </div>
      </div>

      <div v-show="tools" class="bed-tools" @click.stop="wake">
        <p v-if="refused" role="status">手機不讓螢幕一直亮著，先關掉省電模式</p>
        <p v-else>{{ allNight ? '插著充電，把螢幕亮度調低一點' : '30 分鐘後，照手機的設定關螢幕' }}</p>
        <div>
          <button type="button" role="switch" :aria-checked="allNight" data-test="bedside-all-night" @click="setAllNight(!allNight)">
            <i :class="{ on: allNight }"></i>整晚亮著
          </button>
          <button type="button" data-test="bedside-close" @click.stop="emit('close')"><font-awesome-icon icon="fa-solid fa-xmark" />關閉</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useDayWeather } from '../../composables/useDayWeather'
import { useHomeApei } from '../../composables/useHomeApei'
import { useStayAwake } from '../../composables/useStayAwake'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { useTripStore } from '../../stores/trip'
import { bedsidePlan, daysBetween, nudge } from '../../utils/bedside'
import { dayIsoDate, leaveText, tonightStay } from '../../utils/today'
import { legTitle } from '../../utils/transportDisplay'
import { useTabletItinerary } from '../tablet/useTabletItinerary'
import { MORNING_ROOM, NIGHT_ROOM } from './room'
import '@fontsource/huninn/400.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '../mascot/mascot.css'
import '../today/bento.css'

/** 打開時「今天」是第幾天；出發前一天是 -1 */
const props = defineProps<{ dayIndex: number }>()
const emit = defineEmits<{ close: [] }>()
const store = useTripStore()
const { zIndex } = useDynamicZIndex(ref(true))
const { time } = useTabletItinerary()
const { dress } = useHomeApei()

// 過了半夜，今天頁給的 dayIndex 也會自己加一天，所以只記打開那一刻的
const opened = new Date(), openedDay = props.dayIndex
const now = ref(new Date())
const today = computed(() => openedDay + daysBetween(opened, now.value))
const plan = computed(() => bedsidePlan(store.days, today.value, now.value))

// ---- 點一下亮起來，按鈕也才出現 ----
const PEEK = 8_000
const tools = ref(true)
let peek: ReturnType<typeof setTimeout> | undefined
function wake() {
  tools.value = true
  since.value = Date.now()
  clearTimeout(peek)
  peek = setTimeout(() => { tools.value = false }, PEEK)
}
/** 半夜點一下，先看得到明天的行程，幾秒後再暗回去 */
const look = computed(() => plan.value.scene === 'deep' && tools.value ? 'night' : plan.value.scene)
const room = computed(() => dress.value(look.value === 'morn' ? MORNING_ROOM : NIGHT_ROOM))
const shift = computed(() => nudge(now.value))

// ---- 字 ----
const clock = computed(() => `${now.value.getHours()}:${String(now.value.getMinutes()).padStart(2, '0')}`)
const dateLine = computed(() => `${now.value.getMonth() + 1}/${now.value.getDate()}（${'日一二三四五六'[now.value.getDay()]}）${look.value === 'morn' && now.value.getHours() < 11 ? '早安' : ''}`)
const ride = computed(() => { const t = plan.value.event?.transports?.[0]; return t && plan.value.leaveAt !== plan.value.event!.time ? legTitle(t) : '' })
const iso = computed(() => plan.value.dayIndex >= 0 && store.startDate ? dayIsoDate(store.startDate, plan.value.dayIndex) : '')
const weather = useDayWeather(computed(() => store.days[plan.value.dayIndex]?.events || []), computed(() => iso.value ? tonightStay(store.days, iso.value) : null), iso)
const weatherText = computed(() => {
  const w = weather.value
  if (!w) return ''
  const bring = [w.hours.some(h => h.rain !== null && h.rain >= 50) && '傘', w.min <= 12 && '外套'].filter(Boolean).join('和')
  return `${w.label} ${w.min}–${w.max}°${bring ? `，帶${bring}` : ''}`
})

// ---- 螢幕亮多久 ----
const KEY = 'easy_trip_bedside_v1', HALF_HOUR = 30 * 60_000
const allNight = ref((() => { try { return localStorage.getItem(KEY) === 'all' } catch { return false } })())
function setAllNight(on: boolean) {
  allNight.value = on
  try { localStorage.setItem(KEY, on ? 'all' : '30') } catch { /* 存不下就這次有效 */ }
}
const since = ref(Date.now())
const mounted = ref(false)
const refused = useStayAwake(computed(() => mounted.value && (allNight.value || now.value.getTime() - since.value < HALF_HOUR)))

let timer: ReturnType<typeof setInterval> | undefined
const tick = () => { const t = new Date(); if (t.getMinutes() !== now.value.getMinutes() || t.getTime() - now.value.getTime() > 60_000) now.value = t }
/** 螢幕關掉再打開：時間馬上換成現在的，重新算 30 分鐘 */
const back = () => { if (document.visibilityState === 'visible') { now.value = new Date(); wake() } }

const root = ref<HTMLElement | null>(null)
let before: HTMLElement | null = null
onMounted(() => {
  before = document.activeElement as HTMLElement | null
  root.value?.focus()
  mounted.value = true
  wake()
  timer = setInterval(tick, 1000)
  document.addEventListener('visibilitychange', back)
  // Android 收起最上面的狀態列；iPhone 不支援，照樣能用
  void document.documentElement.requestFullscreen?.().catch(() => {})
})
onBeforeUnmount(() => {
  clearInterval(timer)
  clearTimeout(peek)
  document.removeEventListener('visibilitychange', back)
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  before?.focus?.()
})
</script>

<style scoped>
.bed { position: fixed; inset: 0; overflow: hidden; container-type: size; background: #36416A; color: #FFF6E2; font-family: Huninn, 'PingFang TC', 'Noto Sans TC', sans-serif; transition: background-color 1.2s, color 1.2s; outline: none; user-select: none; -webkit-user-select: none; }
.bed-room { position: absolute; left: 0; bottom: 0; width: 100cqw; height: 81.7cqw; pointer-events: none; }
.bed-floor { position: absolute; inset: auto 0 0; height: 0; background: #8C8A5E; }
.bed-text { position: absolute; top: max(9cqh, env(safe-area-inset-top)); left: 0; right: 0; padding: 0 6cqw; text-align: center; transition: transform 3s; }
.bed-time { font: 600 41cqw/.95 'Barlow Condensed', 'Arial Narrow', sans-serif; font-variant-numeric: tabular-nums; }
.bed-date { font-size: 5.2cqw; opacity: .85; }
.bed-next { display: inline-block; max-width: 100%; margin-top: 3cqh; text-align: left; font-size: 5.6cqw; line-height: 1.5; }
.bed-next p { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.bed-next small { display: block; font-size: 4.6cqw; opacity: .8; }

.is-morn { background: #F3D3B0; color: #3A2C22; }
.is-deep { background: #000; color: #A8483A; }
.is-deep .bed-floor { display: none; }
.is-deep .bed-room { filter: brightness(.2) saturate(.6); -webkit-mask: radial-gradient(ellipse 46% 40% at 62% 74%, #000 40%, transparent); mask: radial-gradient(ellipse 46% 40% at 62% 74%, #000 40%, transparent); }

.bed-tools { position: absolute; left: 50%; bottom: max(16px, env(safe-area-inset-bottom)); transform: translateX(-50%); width: min(100% - 24px, 400px); padding: 10px 14px 12px; border-radius: 20px; background: #1D2446; color: #FFF6E2; font-size: 14px; text-align: center; }
.bed-tools div { display: flex; gap: 8px; margin-top: 8px; }
.bed-tools button { flex: 1; min-height: 48px; border-radius: 14px; background: #3B4470; font-size: 16px; display: flex; align-items: center; justify-content: center; gap: 8px; }
.bed-tools button:focus-visible { outline: 3px solid #F6CF57; outline-offset: 2px; }
.bed-tools i { width: 38px; height: 22px; border-radius: 11px; background: #11162E; position: relative; transition: background-color .2s; }
.bed-tools i::after { content: ''; position: absolute; left: 2px; top: 2px; width: 18px; height: 18px; border-radius: 50%; background: #FFF6E2; transition: transform .2s; }
.bed-tools i.on { background: #C99A12; }
.bed-tools i.on::after { transform: translateX(16px); }

/* 比較矮的直放（摺疊手機、平板）：字縮小，不要疊到窗戶 */
@container (min-aspect-ratio: 11/20) {
  .bed-text { top: max(4cqh, env(safe-area-inset-top)); }
  .bed-time { font-size: min(41cqw, 21cqh); }
  .bed-date { font-size: 3.2cqh; }
  .bed-next { margin-top: 1.5cqh; font-size: 3.4cqh; line-height: 1.4; }
  .bed-next small { font-size: 2.9cqh; }
}

/* 橫放：左邊時間，右邊房間 */
@container (min-aspect-ratio: 1/1) {
  .bed-room { left: auto; right: 0; height: 100cqh; width: 122.4cqh; }
  .bed-floor { height: 20.82cqh; background: linear-gradient(#8C8A5E 1.96%, #74724C 1.96% 5.88%, #8C8A5E 5.88% 45.1%, #74724C 45.1% 49.02%, #8C8A5E 49.02%); }
  .bed-text { top: 4cqh; right: auto; width: calc(100cqw - 92cqh); padding: 0 0 0 max(5cqw, env(safe-area-inset-left)); text-align: left; }
  .bed-time { font-size: min(31cqh, 15cqw); }
  .bed-date { font-size: 6cqh; }
  .bed-next { font-size: 5.8cqh; line-height: 1.35; margin-top: 1.5cqh; }
  .bed-next small { font-size: 5cqh; }
  .bed-tools { left: auto; right: max(12px, env(safe-area-inset-right)); transform: none; width: 340px; }
}
</style>
