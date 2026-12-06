<template>
  <div class="px-4 pt-4 pb-40" :class="t.text">
    <div v-if="days.length > 1" class="flex gap-2 mb-3 overflow-x-auto no-scrollbar">
      <button v-for="d in days" :key="d" type="button" class="px-3 py-1.5 rounded-full text-xs shrink-0" :class="day === d ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white font-bold' : t.chip" @click="selectDay(d)">
        Day {{ d + 1 }}{{ trip.days[d]?.dateStr ? ` · ${trip.days[d].dateStr}` : '' }}{{ d === todayIndex ? ' · 今天' : '' }}
      </button>
    </div>

    <div v-if="light" class="rounded-2xl p-4 border" :class="t.lightCard">
      <div class="flex items-center gap-2 text-xs font-bold" :class="t.amber"><span class="w-2 h-2 bg-amber-400 rounded-full animate-pulse"></span>這天的光線 · 依景點座標離線計算</div>
      <div class="grid grid-cols-3 mt-2 text-center">
        <div><div class="text-[10px] text-zinc-500">日出</div><div class="font-bold">{{ light.sunrise }}</div></div>
        <div><div class="text-[10px] text-zinc-500">黃金時段</div><div class="font-bold" :class="t.amber">{{ light.goldenEveningStart }}</div></div>
        <div><div class="text-[10px] text-zinc-500">藍調時刻</div><div class="font-bold" :class="t.sky">~{{ light.blueEnd }}</div></div>
      </div>
      <p v-if="countdown" class="text-[11px] mt-2" :class="t.sub">⏰ {{ countdown }}</p>
    </div>

    <button type="button" class="w-full mt-3 py-3 rounded-2xl text-sm" :class="project.mode === 'quick' ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white font-bold' : t.btn" @click="arriveOpen = true">
      📍 {{ project.mode === 'quick' ? '我到了一個新地點' : '計畫外的地點？加入一組鏡頭' }}
    </button>

    <div v-if="!shots.length" class="mt-6 text-center py-10 rounded-3xl border border-dashed" :class="t.empty">
      <div class="text-4xl">🧭</div><p class="font-bold mt-2">這天還沒有鏡頭</p>
      <p class="text-xs text-zinc-500 mt-1">走到下一個地點時按「我到了」<br />App 會依地點類型給你一組鏡頭</p>
    </div>

    <div v-else-if="current" ref="cardEl" class="mt-4 scroll-mt-28">
      <div class="flex justify-between items-end mb-2">
        <h3 class="font-bold">{{ isPreview ? '預覽 👀' : '下一顆 🎯' }}</h3>
        <span class="text-[11px] text-zinc-500 truncate ml-2">{{ current.scene.time }} {{ current.scene.title }} · {{ MOODS[current.scene.mood]?.emoji }} {{ current.scene.mood }}</span>
      </div>
      <button v-if="isPreview && firstTodo" type="button" class="w-full mb-2 text-[11px] border rounded-xl py-1.5 truncate px-2" :class="t.back" @click="selected = null">↩ 回到下一顆待拍：{{ firstTodo.shot.desc }}</button>
      <div class="rounded-3xl border p-4" :class="[t.card, isPreview ? 'border-sky-400/50' : 'border-orange-400/50']">
        <div class="flex items-center gap-1.5 flex-wrap">
          <button type="button" class="text-[10px] px-1.5 py-0.5 rounded font-bold" :class="t.sizeTag" @click="current.shot.size !== '-' && openPoseSim('size', current.shot.size)">{{ sizeName(current.shot.size) }}{{ current.shot.size !== '-' ? ' ⓘ' : '' }}</button>
          <span class="text-[10px] px-1.5 py-0.5 rounded" :class="t.tag">{{ VLOG_GEAR[current.shot.device].icon }} {{ vlog.prefs.gearModel[current.shot.device] || VLOG_GEAR[current.shot.device].name }} {{ current.shot.lens }}</span>
          <button v-if="current.shot.type !== 'SOUND'" type="button" class="text-[10px] px-1.5 py-0.5 rounded underline decoration-dotted" :class="t.tag" @click="openMoveSim(current.shot.move)">▶ {{ MOVES[current.shot.move].name }} {{ current.shot.sec }}s</button>
          <span v-if="current.shot.status === 'retake'" class="text-[10px] text-amber-500">↻ 重拍</span>
          <span v-if="current.shot.status === 'done'" class="text-[10px] text-emerald-500">✓ 已拍</span>
        </div>
        <p class="text-lg font-bold mt-2 leading-snug">{{ current.shot.desc }}</p>
        <CompositionCard v-if="current.shot.type !== 'SOUND' && current.shot.size !== '-'" :shot="current.shot" :ratio="project.ratio" :category="current.scene.category" :dark="dark" class="mt-3" />
        <div class="mt-3 p-2.5 rounded-xl border text-xs" :class="t.ask">💭 <b>拍之前先問自己：</b>{{ SCENE_ASK[current.scene.mood] }}</div>
        <div v-if="current.shot.moment" class="mt-2 p-2.5 rounded-xl border text-xs" :class="t.moment">⏳ <b>等待瞬間：</b>{{ current.shot.moment }}</div>
        <p v-if="current.shot.type !== 'SOUND'" class="text-xs text-zinc-500 mt-2">👉 {{ MOVES[current.shot.move].how }}</p>
        <div class="grid grid-cols-3 gap-2 mt-4">
          <button type="button" class="py-3 rounded-2xl text-sm" :class="t.btn" @click="mark(current.shot, 'retake')">↻ 重拍</button>
          <button type="button" class="py-3 rounded-2xl text-sm" :class="t.btn" @click="mark(current.shot, 'skipped')">⏭ 略過</button>
          <button type="button" class="py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white text-sm font-bold" @click="mark(current.shot, 'done')">✓ 拍好了</button>
        </div>
        <button type="button" class="w-full mt-2 py-2.5 rounded-2xl border text-xs" :class="t.btn" @click="openCapture(current.shot)">📎 附縮圖 / 速記（選填）</button>
      </div>
    </div>
    <div v-else class="mt-6 text-center py-10 rounded-3xl border" :class="t.done">
      <div class="text-4xl">🎉</div><p class="font-bold mt-2">這天的鏡頭都拍完了</p><p class="text-xs text-zinc-500 mt-1">到「③ 剪輯包」看看素材清單吧</p>
    </div>

    <template v-if="shots.length">
      <div class="mt-6 flex justify-between items-center">
        <h3 class="font-bold text-sm">清單 <span class="text-[10px] text-zinc-500 font-normal">依時間排序 · 點一下預覽鏡頭佈局</span></h3>
        <span class="text-[11px] text-zinc-500">{{ doneCount }}/{{ shots.length }}</span>
      </div>
      <div class="mt-2 space-y-2">
        <div v-for="it in shots" :key="it.shot.id" role="button" tabindex="0"
          class="cursor-pointer flex items-center gap-3 p-3 rounded-2xl border"
          :class="[current && it.shot.id === current.shot.id ? 'border-orange-400/60 bg-orange-500/10' : t.row, it.shot.status === 'done' ? 'opacity-60' : it.shot.status === 'skipped' ? 'opacity-40' : '']"
          @click="preview(it.shot.id)" @keydown.enter="preview(it.shot.id)">
          <button type="button" class="w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0"
            :class="it.shot.status === 'done' ? 'bg-emerald-500 border-emerald-500 text-white' : it.shot.status === 'retake' ? 'border-amber-400 text-amber-500' : t.circle"
            :aria-label="it.shot.status === 'done' ? '取消已拍' : '標記拍好了'"
            @click.stop="mark(it.shot, it.shot.status === 'done' ? 'todo' : 'done')">{{ it.shot.status === 'done' ? '✓' : it.shot.status === 'retake' ? '↻' : '' }}</button>
          <div class="flex-1 min-w-0">
            <div class="text-[10px] text-zinc-500 truncate">{{ it.scene.time }} · {{ it.scene.title }} · {{ sizeName(it.shot.size) }} · {{ VLOG_GEAR[it.shot.device].icon }}</div>
            <div class="text-sm truncate" :class="it.shot.status === 'done' ? 'line-through' : ''">{{ it.shot.desc }}</div>
          </div>
          <VlogThumb v-if="it.shot.thumbId" :id="it.shot.thumbId" img-class="w-10 h-10 rounded-lg object-cover" />
        </div>
      </div>
    </template>

    <template v-if="dayNotes.length">
      <h3 class="font-bold text-sm mt-6">速記 & 靈感</h3>
      <div class="mt-2 space-y-2">
        <div v-for="n in dayNotes" :key="n.id" class="p-3 rounded-2xl flex gap-3" :class="t.row">
          <VlogThumb v-if="n.thumbId" :id="n.thumbId" img-class="w-12 h-12 rounded-lg object-cover" />
          <div class="text-xs"><div class="text-zinc-500">{{ n.tag }} · {{ n.time }}{{ n.place ? ` · 📍${n.place}` : '' }}</div><div class="mt-0.5" :class="t.text">{{ n.text || '（只有圖片）' }}</div></div>
        </div>
      </div>
    </template>

    <button type="button" class="vlog-fab fixed left-4 md:bottom-[calc(112px+env(safe-area-inset-bottom,0px))] w-12 h-12 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-xl shadow-orange-500/30 text-xl z-30 bottom-[calc(80px+env(safe-area-inset-bottom,0px))]" aria-label="快速速記" @click="openCapture(null)">＋</button>

    <VlogCaptureSheet :open="captureOpen" :project-id="project.id" :shot="captureShot" :place="current?.scene.title" :dark="dark" @close="captureOpen = false" />
    <VlogArriveSheet :open="arriveOpen" :project="project" :day-index="day" :dark="dark" @close="arriveOpen = false" @added="onAdded" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import type { VlogProject, VlogScene, VlogShot, VlogShotStatus } from '../../stores/trip'
import { MOVES, VLOG_GEAR, sizeName } from '../../data/vlog/meta'
import { MOODS, SCENE_ASK } from '../../data/vlog/feelings'
import { dayDate, lightFor } from '../../services/vlogBuilder'
import { hhmmToMin } from '../../utils/sunTimes'
import { useVlogTrip } from '../../composables/useVlogTrip'
import { openMoveSim, openPoseSim, vlogToast } from '../../composables/useVlogUi'
import CompositionCard from './CompositionCard.vue'
import VlogThumb from './VlogThumb.vue'
import VlogCaptureSheet from './VlogCaptureSheet.vue'
import VlogArriveSheet from './VlogArriveSheet.vue'

const props = defineProps<{ project: VlogProject; dark?: boolean }>()
// 預設淺色，和 App 其他頁一致；🌙 夜間／戶外模式時改成暗色（不刺眼、接近相機 App）
const t = computed(() => props.dark ? {
  text: 'text-white', sub: 'text-zinc-300', chip: 'bg-white/5 text-zinc-400', btn: 'bg-white/5 border-white/10 text-zinc-200',
  lightCard: 'bg-gradient-to-br from-amber-500/25 via-orange-500/15 to-transparent border-amber-400/30', amber: 'text-amber-300', sky: 'text-sky-300',
  empty: 'bg-white/5 border-white/15', back: 'text-orange-300 bg-orange-500/10 border-orange-400/30', card: 'bg-zinc-900',
  sizeTag: 'bg-white text-black', tag: 'bg-white/10', ask: 'bg-sky-400/10 border-sky-400/30 text-sky-200', moment: 'bg-amber-400/10 border-amber-400/30 text-amber-200',
  done: 'bg-emerald-500/10 border-emerald-400/30', row: 'bg-white/5 border-transparent', circle: 'border-white/30',
} : {
  text: 'text-zinc-800', sub: 'text-zinc-600', chip: 'bg-white border border-zinc-200 text-zinc-500', btn: 'bg-white border border-zinc-200 text-zinc-700',
  lightCard: 'bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200', amber: 'text-amber-600', sky: 'text-sky-600',
  empty: 'bg-white border-zinc-300', back: 'text-orange-600 bg-orange-50 border-orange-200', card: 'bg-white shadow-sm',
  sizeTag: 'bg-zinc-800 text-white', tag: 'bg-zinc-100 text-zinc-700', ask: 'bg-sky-50 border-sky-200 text-sky-800', moment: 'bg-amber-50 border-amber-200 text-amber-800',
  done: 'bg-emerald-50 border-emerald-200', row: 'bg-white border-zinc-200/70 shadow-sm', circle: 'border-zinc-300',
})
const { trip, vlog, todayIndex, fallbackCoord } = useVlogTrip()

const days = computed(() => {
  const set = new Set(props.project.chapters.filter(c => c.scenes.length).map(c => c.dayIndex))
  if (todayIndex.value >= 0) set.add(todayIndex.value)
  if (!set.size) set.add(0)
  return [...set].sort((a, b) => a - b)
})
const day = ref(todayIndex.value >= 0 ? todayIndex.value : days.value[0])
const selected = ref<string | null>(null)
const cardEl = ref<HTMLElement | null>(null)
const captureOpen = ref(false)
const captureShot = ref<VlogShot | null>(null)
const arriveOpen = ref(false)

// 拍攝順序 = 時間順序；剪輯順序 = 故事順序（在剪輯包重排）
const shots = computed(() => props.project.chapters.filter(c => c.dayIndex === day.value).flatMap(c => c.scenes)
  .sort((a, b) => (hhmmToMin(a.time) ?? 9999) - (hhmmToMin(b.time) ?? 9999))
  .flatMap((scene: VlogScene) => scene.shots.map(shot => ({ scene, shot }))))
const firstTodo = computed(() => shots.value.find(s => s.shot.status === 'todo' || s.shot.status === 'retake'))
const current = computed(() => shots.value.find(s => s.shot.id === selected.value) || firstTodo.value)
const isPreview = computed(() => !!current.value && !!firstTodo.value && current.value.shot.id !== firstTodo.value.shot.id)
const doneCount = computed(() => shots.value.filter(s => s.shot.status === 'done').length)
const dayNotes = computed(() => props.project.notes.filter(n => {
  const d = new Date(n.createdAt)
  const start = dayDate(trip.startDate, day.value)
  return d.toDateString() === start.toDateString() || todayIndex.value < 0
}).slice().reverse())

const light = computed(() => {
  const s = shots.value.find(x => x.scene.lat !== undefined)?.scene
  return lightFor({ lat: s?.lat, lng: s?.lng, dayIndex: day.value }, { startDate: trip.startDate, fallbackCoord: fallbackCoord.value })
})
const nowMin = ref(new Date().getHours() * 60 + new Date().getMinutes())
const timer = setInterval(() => { nowMin.value = new Date().getHours() * 60 + new Date().getMinutes() }, 60000)
onBeforeUnmount(() => clearInterval(timer))
const countdown = computed(() => {
  if (!light.value || day.value !== todayIndex.value) return ''
  const gs = hhmmToMin(light.value.goldenEveningStart)!, ss = hhmmToMin(light.value.sunset)!
  const t = nowMin.value
  if (t < gs) {
    const left = gs - t
    const goldenScene = shots.value.find(x => x.scene.golden && x.shot.status !== 'done')?.scene
    return `黃金時段還有 ${Math.floor(left / 60) ? `${Math.floor(left / 60)} 小時 ` : ''}${left % 60} 分${goldenScene ? `，建議 ${light.value.goldenEveningStart} 前到「${goldenScene.title}」` : ''}`
  }
  if (t <= ss) return `🌇 現在就是黃金時段！還有 ${ss - t} 分鐘`
  return ''
})

function selectDay(d: number) { day.value = d; selected.value = null }
async function preview(id: string) {
  selected.value = id
  await nextTick()
  cardEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
function mark(shot: VlogShot, status: VlogShotStatus) {
  vlog.updateShot(props.project.id, shot.id, { status, doneAt: status === 'done' ? new Date().toISOString() : undefined })
  if (selected.value === shot.id) selected.value = null
  if (status === 'done') vlogToast('已記錄')
}
function openCapture(shot: VlogShot | null) { captureShot.value = shot; captureOpen.value = true }
function onAdded() { selected.value = null }
</script>

<style scoped>
.no-scrollbar::-webkit-scrollbar { display: none; }
.no-scrollbar { scrollbar-width: none; }
</style>
