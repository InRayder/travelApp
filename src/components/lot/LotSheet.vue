<template>
  <!-- 阿琵抽籤：從還沒排的攻略和備案抽一個，抽到可以直接排進今天 -->
  <TodaySheet :isOpen="lotSheet.open" title="阿琵抽籤" data-test="lot-sheet" @close="close">
    <div class="grid grid-cols-3 gap-2" role="radiogroup" aria-label="抽什麼">
      <button v-for="k in KINDS" :key="k.id" type="button" role="radio" :aria-checked="kind === k.id" class="h-12 rounded-2xl font-bold" :class="kind === k.id ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]'" :data-test="`lot-kind-${k.id}`" @click="choose(k.id)">{{ k.name }}</button>
    </div>

    <div ref="stage" class="stage ap-scene mt-3 rounded-[22px] bg-[#F6E3C0]" :class="{ 'is-shaking': shaking, 'is-out': !!got, 'ap-rest': !awake }">
      <!-- eslint-disable vue/no-v-html -- 都是 App 自己畫的圖 -->
      <svg :viewBox="box" class="h-[150px] w-auto" aria-hidden="true"><g class="ap-hop" v-html="doll"></g></svg>
      <svg viewBox="0 -34 118 244" class="tube h-[150px] w-auto" aria-hidden="true"><g v-html="TUBE_BACK"></g><g class="stick" v-html="TUBE_STICK"></g><g v-html="TUBE_FRONT"></g></svg>
      <!-- eslint-enable vue/no-v-html -->
    </div>

    <div class="mt-3 min-h-[84px]" aria-live="polite">
      <div v-if="got" class="px-4 py-3 rounded-[18px] bg-white border border-[#EDE6D3]" data-test="lot-result">
        <div class="text-[13px] text-[#6E695F]">阿琵說就是這裡</div>
        <h3 class="text-[22px] leading-snug font-black break-words">{{ got.title }}</h3>
        <p class="text-sm text-[#55504A]">{{ about }}</p>
        <a :href="mapOf(got)" target="_blank" rel="noopener" class="min-h-11 -mb-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#7A5A00]" data-test="lot-map"><font-awesome-icon icon="fa-solid fa-map-location-dot" />看地圖</a>
      </div>
      <p v-else-if="shaking" class="pt-6 text-center text-lg font-black">搖一搖…</p>
      <div v-else-if="!pool.length" class="px-4 py-3 rounded-[18px] bg-[#F3ECDA] text-[15px]" data-test="lot-empty">
        <template v-if="near && all.length">附近 1 公里內沒有。關掉「只抽附近的」，還有 {{ all.length }} 個可以抽。</template>
        <template v-else>籤筒是空的。先在「攻略」收幾個{{ kind === 'spot' ? '想去' : '想吃' }}的，還沒排進行程的就會放進來。<RouterLink to="/guides" class="min-h-11 -mb-2 flex items-center font-bold text-[#7A5A00]" data-test="lot-guides" @click="close">去攻略看看</RouterLink></template>
      </div>
      <p v-else class="pt-6 text-center text-lg font-black" data-test="lot-count">籤筒裡有 {{ pool.length }} 支籤</p>
    </div>

    <template v-if="got">
      <p v-if="put" class="mt-3 min-h-12 px-4 py-2 rounded-2xl bg-[#E3ECD6] text-[#2F4A1C] font-bold flex items-center" role="status" data-test="lot-done">
        <span class="flex-1 min-w-0">{{ got.title }}排進{{ dayText }} {{ put.time }}</span><button type="button" class="h-11 px-3 font-black underline" data-test="lot-undo" @click="undo">復原</button>
      </p>
      <div v-else-if="store.canEditTrip" class="mt-3 flex gap-2">
        <input v-model="time" type="time" class="h-14 w-[142px] shrink-0 px-3 rounded-2xl border border-[#D8CFBA] bg-white text-base tabular-nums" aria-label="排在幾點" data-test="lot-time" />
        <button type="button" class="flex-1 h-14 rounded-2xl bg-[#E6B422] font-black text-[17px]" :disabled="!time" data-test="lot-put" @click="add">排進{{ dayText }}</button>
      </div>
    </template>
    <button v-if="pool.length" type="button" class="mt-2 w-full h-14 rounded-2xl font-black text-[17px] disabled:opacity-60" :class="got ? 'bg-[#F3ECDA]' : 'bg-[#E6B422]'" :disabled="shaking" data-test="lot-draw" @click="draw">{{ got ? '不要這個，再抽一次' : '抽一支' }}</button>

    <button v-if="all.length" type="button" role="switch" :aria-checked="near" class="mt-3 w-full min-h-12 flex items-center gap-3 text-left" :disabled="locating" data-test="lot-near" @click="toggleNear">
      <span class="flex-1 min-w-0"><span class="block text-[15px] font-bold">只抽附近的</span><span class="block text-[13px] text-[#6E695F]" data-test="lot-near-note">{{ nearNote }}</span></span>
      <span class="shrink-0 w-11 h-6 rounded-full p-0.5 transition-colors" :class="near ? 'bg-[#2F6B33]' : 'bg-[#CFC6AF]'"><span class="block w-5 h-5 rounded-full bg-white transition-transform" :class="near ? 'translate-x-5' : ''"></span></span>
    </button>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { drawLot, lotPool, type Lot, type LotKind } from '../../../shared/lots'
import { lotSheet } from '../../composables/useLots'
import { useOnScreen } from '../../composables/useOnScreen'
import { buzz } from '../../composables/usePhone'
import { tallyOf } from '../../services/ideaPool'
import { whereNow } from '../../services/parked'
import { distanceKm } from '../../services/tripCheck'
import { homeOutfit } from '../../services/wardrobe'
import { useTripStore } from '../../stores/trip'
import type { Event, Guide } from '../../stores/types'
import { dateText } from '../../utils/dayLabel'
import { guideCategory } from '../../utils/guidePlan'
import { dayIsoDate, localIsoDate } from '../../utils/today'
import { lotTime, mealName, nearLots } from '../../utils/lot'
import { kmText } from '../../utils/routeOrder'
import { dollBox, dollInner } from '../mascot/doll'
import TodaySheet from '../today/TodaySheet.vue'
import { TUBE_BACK, TUBE_FRONT, TUBE_STICK } from './tube'
import '../mascot/mascot.css'

const store = useTripStore()
const stage = ref<HTMLElement | null>(null), awake = useOnScreen(stage)
const doll = computed(() => dollInner(homeOutfit.value, true)), box = computed(() => dollBox(homeOutfit.value).join(' '))

const kind = ref<LotKind>('meal'), now = ref(new Date())
const KINDS = computed<{ id: LotKind; name: string }[]>(() => [{ id: 'meal', name: mealName(now.value) }, { id: 'cafe', name: '咖啡甜點' }, { id: 'spot', name: '去哪玩' }])
const lots = computed(() => lotPool({ guides: Object.entries(store.attractionGuides || {}).map(([key, guide]) => ({ key, guide })), backups: store.backups, days: store.days }))
const all = computed(() => lots.value.filter(l => l.kind === kind.value))

// ---- 只抽附近的：位置只在這個視窗用，不存也不上傳 ----
const near = ref(false), locating = ref(false), here = ref<{ lat: number; lng: number } | null>(null), noPlace = ref(false)
const nearby = computed(() => here.value ? nearLots(all.value, here.value) : { near: [], lost: 0 })
const pool = computed(() => near.value ? nearby.value.near : all.value)
const nearNote = computed(() => locating.value ? '找現在的位置…' : noPlace.value ? '抓不到現在的位置，到瀏覽器設定允許位置再試'
  : near.value && nearby.value.lost ? `1 公里內；有 ${nearby.value.lost} 個不知道位置，沒放進去` : '離現在的位置 1 公里內，走得到')
async function toggleNear() {
  reset()
  if (near.value) { near.value = false; return }
  const mine = turn
  locating.value = true
  noPlace.value = false
  const p = await whereNow()
  locating.value = false
  if (mine !== turn) return
  here.value = p || null
  noPlace.value = !p
  near.value = !!p
}

// ---- 抽 ----
const got = ref<Lot | null>(null), shaking = ref(false), used = ref<string[]>([])
const time = ref(''), put = ref<{ id: string; time: string; lot: Lot; status?: Guide['status']; backup?: Event } | null>(null)
let turn = 0, timer: ReturnType<typeof setTimeout> | undefined
function reset() { turn++; clearTimeout(timer); got.value = put.value = null; shaking.value = false; used.value = [] }
function choose(k: LotKind) { reset(); kind.value = k }
function draw() {
  const list = pool.value
  if (!list.length || shaking.value) return
  if (used.value.length >= list.length) used.value = got.value ? [got.value.id] : []
  const next = drawLot(list, used.value)
  got.value = put.value = null
  shaking.value = true
  buzz(30)
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  timer = setTimeout(() => {
    shaking.value = false
    got.value = next
    used.value = [...used.value, next!.id]
    now.value = new Date()
    time.value = lotTime(kind.value, now.value)
    buzz(15)
  }, still ? 200 : 1300)
}
/** 誰想去、多遠 */
const about = computed(() => {
  const l = got.value
  if (!l) return ''
  const who = l.from === 'guide' ? tallyOf(l.id).voters.map(v => v.name) : []
  const km = here.value && near.value ? distanceKm(here.value, l) : null
  return [km !== null ? `直線 ${kmText(km)}` : '', who.length ? `${who.join('、')}想去` : l.from === 'backup' ? '備案裡的' : '攻略裡收藏的'].filter(Boolean).join('，')
})
const mapOf = (l: Lot) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([l.title, l.place !== l.title ? l.place : ''].filter(Boolean).join(' '))}`

// ---- 排進今天 ----
const dayText = computed(() => { const d = store.days[lotSheet.day]; return !d ? '' : dayIsoDate(store.startDate, lotSheet.day) === localIsoDate(now.value) ? '今天' : ` ${dateText(d.dateStr).replace(/（.*/, '')} ` })
function add() {
  const l = got.value, day = lotSheet.day
  if (!l || !store.days[day] || !store.guardEdit()) return
  const id = crypto.randomUUID()
  if (l.from === 'backup') {
    const i = store.backups.findIndex(b => String(b.id || b.title) === l.id)
    if (i < 0) return
    const backup = JSON.parse(JSON.stringify(store.backups[i])) as Event
    store.promoteBackupToEvent(i, day, { ...backup, id, time: time.value, endTime: undefined })
    put.value = { id, time: time.value, lot: l, backup }
  } else {
    const guide = store.attractionGuides[l.key]
    if (!guide) return
    store.addEvent(day, {
      id, title: l.key, location: guide.location?.name || l.key, category: guideCategory(guide), cost: 0, time: time.value,
      notes: guide.user_notes || guide.desc || '', linkedGuide: l.key, ...(l.lat != null ? { lat: l.lat, lng: l.lng } : {}),
    })
    put.value = { id, time: time.value, lot: l, status: guide.status }
    if (guide.status === 'want_to_go') store.updateGuide(l.key, { ...guide, status: 'planned' })
  }
  buzz(15)
}
function undo() {
  const p = put.value
  if (!p) return
  const day = store.days.findIndex(d => d.events.some(e => e.id === p.id))
  if (day >= 0) store.removeEvent(day, p.id)
  if (p.backup) store.addBackup(p.backup)
  const g = store.attractionGuides[p.lot.key]
  if (g && p.status && g.status !== p.status) store.updateGuide(p.lot.key, { ...g, status: p.status })
  put.value = null
}

watch(() => lotSheet.open, open => {
  reset()
  if (!open) return
  now.value = new Date()
  near.value = noPlace.value = false
  here.value = null
  // 下午先抽咖啡，沒有就看吃飯的；都沒有才是去哪玩
  const h = now.value.getHours(), order: LotKind[] = h >= 14 && h < 17 ? ['cafe', 'meal', 'spot'] : ['meal', 'cafe', 'spot']
  kind.value = order.find(k => lots.value.some(l => l.kind === k)) || order[0]
}, { immediate: true })
watch(() => store.id, () => { lotSheet.open = false })
onBeforeUnmount(() => clearTimeout(timer))
const close = () => { lotSheet.open = false }
</script>

<style scoped>
.stage { height: 172px; padding: 0 12px 12px; display: flex; align-items: flex-end; justify-content: center; gap: 18px; overflow: hidden; }
.tube { transform-origin: 50% 90%; }
.stick { transform: translateY(26px); transition: transform .45s cubic-bezier(.3, 1.5, .5, 1); }
.is-out .stick { transform: translateY(-34px); }
.is-shaking .tube { animation: lot-shake .16s ease-in-out infinite alternate; }
@keyframes lot-shake { from { transform: rotate(-13deg) translateY(-6px) } to { transform: rotate(11deg) } }
@media (prefers-reduced-motion: reduce) { .stick { transition: none; } .is-shaking .tube { animation: none; } }
</style>
