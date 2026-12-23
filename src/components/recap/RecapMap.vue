<template>
  <div class="relative w-full h-full">
    <div ref="container" class="w-full h-full relative z-0 isolate" role="img" :aria-label="label"></div>
    <div v-if="loading" class="absolute inset-0 z-[5] flex items-center justify-center bg-[#F1EADB] text-sm text-[#6E695F] pointer-events-none" role="status" data-test="recap-map-loading">
      <font-awesome-icon icon="fa-solid fa-spinner" spin class="mr-1.5" />地圖載入中…
    </div>
    <button v-if="!loading" type="button" class="absolute top-2 right-2 z-10 h-10 px-3.5 rounded-full text-sm font-bold shadow-md"
      :class="unlocked ? 'bg-[#E6B422] text-[#2E2C29]' : 'bg-white/95 text-[#33312D]'" :aria-pressed="unlocked" data-test="recap-map-lock" @click="toggleLock">
      <font-awesome-icon :icon="unlocked ? 'fa-solid fa-lock' : 'fa-solid fa-hand'" class="mr-1.5" />{{ unlocked ? '鎖定地圖' : '移動地圖' }}
    </button>
  </div>
</template>

<script setup lang="ts">
// 旅程回顧的足跡地圖：每天一種顏色的路線與編號，點一站顯示那站的名字與讚雷
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
// @ts-ignore
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { addBaseLayers } from '../../utils/mapTiles'
import { escapeHtml } from '../../utils/escapeHtml'
import { useTripStore } from '../../stores/trip'
import type { RecapDay, RecapSpot } from '../../utils/recap'
import { dayColor } from './recapColors'

const props = defineProps<{ days: RecapDay[]; spots: RecapSpot[] }>()

const container = ref<HTMLElement | null>(null)
const store = useTripStore()
/** 底圖還沒畫出來 */
const loading = ref(true)
let map: L.Map | null = null
let layer: L.LayerGroup | null = null
/** 預設鎖住：滑過地圖時是捲頁面，不會拖到地圖；點一站看名字照常 */
const unlocked = ref(false)

function applyLock() {
  if (!map) return
  for (const h of [map.dragging, map.touchZoom, map.scrollWheelZoom, map.doubleClickZoom, map.boxZoom, map.keyboard]) {
    if (unlocked.value) h?.enable()
    else h?.disable()
  }
}
function toggleLock() {
  unlocked.value = !unlocked.value
  applyLock()
  // 鎖回去就回到看得到整趟的範圍
  if (!unlocked.value) fitAll()
}

const label = computed(() => `足跡地圖：${props.days.length} 天、${props.days.reduce((s, d) => s + d.stops.filter(x => x.lat != null).length, 0)} 個地點`)

function render() {
  if (!map || !layer) return
  layer.clearLayers()
  const all: L.LatLngExpression[] = []
  props.days.forEach(d => {
    const color = dayColor(d.index)
    const pts = d.stops.filter(s => s.lat != null && s.lng != null)
    const line: L.LatLngExpression[] = pts.map(s => [s.lat!, s.lng!])
    if (line.length > 1) L.polyline(line, { color, weight: 3, opacity: 0.85 }).addTo(layer!)
    pts.forEach(s => {
      const spot = props.spots.find(x => x.id === s.id)
      const rating = spot ? `<br>${spot.up ? `👍 ${spot.up}` : ''}${spot.down ? ` 👎 ${spot.down}` : ''}` : ''
      L.circleMarker([s.lat!, s.lng!], { radius: 6, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 })
        .bindPopup(`<b>Day ${d.index + 1}</b>　${escapeHtml(s.title)}${rating}`)
        .addTo(layer!)
      all.push([s.lat!, s.lng!])
    })
  })
  bounds = all.length ? L.latLngBounds(all) : null
  fitAll()
}

let bounds: L.LatLngBounds | null = null
function fitAll() {
  if (bounds) map?.fitBounds(bounds, { padding: [24, 24], maxZoom: 13 })
}

/** 底圖最多等這麼久，之後先露出路線 */
const MAX_WAIT = 8000
let observer: IntersectionObserver | null = null
let timer: ReturnType<typeof setTimeout> | null = null

function start() {
  if (!container.value || map) return
  map = L.map(container.value, { zoomControl: false, attributionControl: true }).setView([33.59, 130.42], 9)
  timer = setTimeout(() => { loading.value = false }, MAX_WAIT)
  addBaseLayers(map, store.settings.mapStyle, () => { loading.value = false })
  layer = L.layerGroup().addTo(map)
  applyLock()
  render()
}

// 畫地圖很吃力：快捲到時才開始，也讓頁面其他內容先顯示
onMounted(() => {
  if (typeof IntersectionObserver === 'undefined') { start(); return }
  observer = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return
    observer?.disconnect()
    timer = setTimeout(start, 100)
  }, { rootMargin: '200px' })
  observer.observe(container.value!)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  if (timer) clearTimeout(timer)
  map?.remove()
  map = null
})
watch(() => [props.days, props.spots], render, { deep: true })
</script>
