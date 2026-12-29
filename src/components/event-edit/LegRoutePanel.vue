<template>
  <!-- 查路線：步行、開車直接算；大眾運輸開 Google 地圖查，再用截圖帶回 -->
  <section v-if="from" class="rounded-2xl border border-[#E5DFCE] bg-[#FDFCF6] p-4 space-y-3 text-[#33312D]" data-test="leg-route" aria-label="查路線">
    <div>
      <h5 class="text-sm font-bold">查路線</h5>
      <p class="text-xs text-[#6E695F] mt-0.5 break-words">{{ nameOf(from) }} → {{ nameOf(to) }}</p>
    </div>

    <div v-if="hasPoints" class="grid grid-cols-2 gap-2">
      <button
        v-for="o in options" :key="o.mode" type="button" :disabled="!o.route"
        class="min-h-[56px] rounded-xl border border-[#E5DFCE] bg-white px-3 py-2 text-left hover:border-[#E6B422] disabled:opacity-60 disabled:hover:border-[#E5DFCE]"
        :data-test="`route-${o.mode}`" @click="applyRoute(o.mode)"
      >
        <span class="flex items-center gap-1.5 text-xs text-[#6E695F]"><font-awesome-icon :icon="o.icon" />{{ o.label }}</span>
        <span v-if="o.loading" class="block text-sm">計算中…</span>
        <span v-else-if="o.route" class="block text-sm font-bold">{{ o.route.minutes }} 分・{{ formatKm(o.route.km) }}</span>
        <span v-else class="block text-sm">查不到</span>
      </button>
    </div>
    <p v-else class="text-xs text-[#6E695F]">兩站都有經緯度，才能自動算步行和開車。</p>

    <div class="flex flex-wrap gap-2">
      <a :href="googleTransitUrl(from, to)" target="_blank" rel="noopener" data-test="route-google"
        class="flex-1 min-w-[140px] h-11 rounded-xl bg-[#2E2C29] text-white text-sm font-bold flex items-center justify-center gap-2">
        <font-awesome-icon icon="fa-solid fa-train-subway" />Google 地圖查
      </a>
      <label v-if="canReadShot" class="flex-1 min-w-[140px] h-11 rounded-xl border border-[#E5DFCE] bg-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer" :class="{ 'opacity-60 pointer-events-none': reading }">
        <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" />{{ reading ? '讀取中…' : '用截圖帶入' }}
        <input type="file" accept="image/*" class="hidden" :disabled="reading" data-test="route-shot" @change="onShot" />
      </label>
    </div>
    <p class="text-xs text-[#6E695F]">{{ canReadShot ? '電車、公車：先到 Google 地圖查，把路線詳情截圖，再用截圖帶入（1 次 AI）。' : '電車、公車到 Google 地圖查。開通 AI 後可以用截圖帶入。' }}</p>

    <p v-if="error" class="text-sm text-red-600" role="alert" data-test="route-error">{{ error }}</p>
    <div v-if="undo" class="rounded-xl bg-[#FFF6DB] text-[#7A5B00] text-sm px-3 py-2 flex items-center gap-2" role="status" data-test="route-applied">
      <span class="flex-1">{{ applied }}，請核對後儲存。</span>
      <button type="button" class="font-bold underline shrink-0 h-9 px-1" data-test="route-undo" @click="restore">復原</button>
    </div>
    <p v-if="hasPoints" class="text-[11px] text-[#8C877D]">步行、開車路線：<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" class="underline underline-offset-2">© OpenStreetMap 貢獻者</a>，開車不含塞車。<a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener" class="underline underline-offset-2">地圖有錯？</a></p>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import type { Event, Transport } from '../../stores/types'
import { useTripStore } from '../../stores/trip'
import { formatKm, getRoute, googleTransitUrl, pointOf, type Route, type RouteMode } from '../../services/routing'
import { readRouteShot } from '../../services/routeShot'
import { dataUrlToAiImage, toAiError } from '../../services/geminiClient'
import { shrinkImageDataUrl } from '../../utils/imageResize'
import { applyAiTransportSuggestion } from '../../utils/eventForm'
import { addMinutes } from '../../utils/time'

const props = defineProps<{ from: Event | null; to: Event; canReadShot: boolean }>()
const transports = defineModel<Transport[] | undefined>('transports')
const store = useTripStore()

const nameOf = (e: Event) => e.title || e.location || '這一站'
const a = computed(() => pointOf(props.from))
const b = computed(() => pointOf(props.to))
const hasPoints = computed(() => !!a.value && !!b.value)

const options = reactive<{ mode: RouteMode; label: string; icon: string; loading: boolean; route: Route | null }[]>([
  { mode: 'walk', label: '步行', icon: 'fa-solid fa-person-walking', loading: false, route: null },
  { mode: 'drive', label: '開車／計程車', icon: 'fa-solid fa-car', loading: false, route: null }
])

let round = 0
let typing: ReturnType<typeof setTimeout> | undefined
const load = (delay: number) => {
  const id = ++round
  clearTimeout(typing)
  options.forEach(o => { o.route = null; o.loading = hasPoints.value })
  if (!a.value || !b.value) return
  const from = a.value, to = b.value
  // 使用者正在打經緯度時先等一下，不要每個字都查
  typing = setTimeout(() => options.forEach(async o => {
    const route = await getRoute(o.mode, from, to)
    if (id !== round) return
    o.route = route
    o.loading = false
  }), delay)
}
load(0)
watch(() => [a.value?.lat, a.value?.lng, b.value?.lat, b.value?.lng], () => load(800))

const undo = ref<Transport[] | null>(null)
const applied = ref('')
const error = ref('')
const replace = (next: Transport[], message: string) => {
  undo.value = JSON.parse(JSON.stringify(transports.value || []))
  transports.value = next
  applied.value = message
  error.value = ''
}
const restore = () => {
  if (undo.value) transports.value = undo.value
  undo.value = null
}

const applyRoute = (mode: RouteMode) => {
  const o = options.find(x => x.mode === mode)
  if (!o?.route) return
  const old = transports.value?.length === 1 ? transports.value[0] : undefined
  // 原本就選計程車的話保留，其他一律當自駕
  const type: Transport['type'] = mode === 'walk' ? 'walk' : old?.type === 'taxi' ? 'taxi' : 'drive'
  const time = props.to.time
  replace([{
    ...(old?.type === type ? old : {}),
    type, duration: o.route.minutes, distanceKm: o.route.km,
    dep: time ? addMinutes(time, -o.route.minutes) : '', arr: time || ''
  }], `已帶入${mode === 'walk' ? '步行' : '開車'} ${o.route.minutes} 分`)
}

const reading = ref(false)
let controller: AbortController | null = null
const readFile = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader()
  r.onload = () => resolve(String(r.result))
  r.onerror = () => reject(r.error)
  r.readAsDataURL(file)
})
const onShot = async (e: globalThis.Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || reading.value) return
  error.value = ''
  reading.value = true
  controller = new AbortController()
  const { signal } = controller
  try {
    const image = dataUrlToAiImage(await shrinkImageDataUrl(await readFile(file), 1600, 0.82, 0))
    const segments = await readRouteShot(image, { config: store.settings.aiSettings, currency: store.settings.currency, signal })
    if (signal.aborted) return
    if (!segments.length) {
      error.value = '這張圖讀不到路線。請打開其中一條路線的詳情再截圖。'
      return
    }
    const next: Transport[] = []
    applyAiTransportSuggestion(next, 0, { segments })
    replace(next, `已從截圖帶入 ${next.length} 段`)
  } catch (err) {
    if (!signal.aborted) error.value = toAiError(err).message
  } finally {
    reading.value = false
  }
}

onBeforeUnmount(() => {
  round++
  clearTimeout(typing)
  controller?.abort()
})
</script>
