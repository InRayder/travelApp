<template>
  <div class="relative w-full h-full">
    <div ref="container" class="trip-map w-full h-full" role="region" aria-label="行程地圖"></div>
    <MapLegCard v-if="focus && ('leg' in focus || !ownStopCard)" ref="card" class="absolute z-[1000]" :class="CARD_AT[cardAt || 'bottom']" :events="events" :focus="focus" :notes="notes" @leg="i => focus = { leg: i }" @close="focus = null" />
  </div>
</template>

<script setup lang="ts">
import { displayPrefs } from '../../services/displayPrefs'
import { nextTick, ref, watch, onMounted, onBeforeUnmount } from 'vue'
// @ts-ignore
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { addBaseLayers, replaceBaseLayers } from '../../utils/mapTiles'
import MapLegCard from './MapLegCard.vue'
import { drawLegLines, type LegLines } from '../../utils/legLines'
import { addMetroLayer, type MetroLayer } from '../../utils/metroLayer'
import { fitPaddingIn, type Padding } from '../../utils/mapPadding'
import { escapeHtml } from '../../utils/escapeHtml'
import type { Event } from '../../stores/trip.ts'
import { categoryStyle } from './categoryStyle'

const props = defineProps<{
  events: Event[]
  selectedIndex: number
  /** 對焦時預留的邊距 [上, 右, 下, 左]，避免點位被浮動面板蓋住 */
  fitPadding?: [number, number, number, number]
  /** 交通小卡放哪裡：手機在下緣，電腦在左下（fitPadding 已經讓開），直向平板在上面 */
  cardAt?: 'bottom' | 'left' | 'top'
  /** 點站時外面已經有詳細卡，地圖上就不再放一張 */
  ownStopCard?: boolean
}>()
const emit = defineEmits<{ (e: 'select', index: number, /** 再點一次同一站會取消 */ on: boolean): void; /** 正在看哪一段（抵達那站的順序），沒有就是 null */ (e: 'leg', to: number | null): void }>()

const container = ref<HTMLElement | null>(null)
let map: L.Map | null = null
let layer: L.LayerGroup | null = null
let legs: LegLines | null = null
let pins: (L.Marker | undefined)[] = []
const EVEN: Padding = [40, 40, 40, 40]
const CARD_AT = { bottom: 'left-3 right-3 bottom-9', left: 'left-5 bottom-5 w-[400px] max-w-[calc(100%-40px)]', top: 'left-5 top-[190px] w-[400px]' }
/** 點了哪一站（亮前後兩段），或哪一段（用抵達那站的順序） */
const focus = ref<{ stop: number } | { leg: number } | null>(null)
const notes = ref<Record<number, string>>({})
const card = ref<{ $el: HTMLElement } | null>(null)
/** 前後最近、有座標的站 */
const near = (i: number, step: 1 | -1) => { for (let n = i + step; props.events[n]; n += step) if (props.events[n].lat != null) return n; return -1 }

function paint(move: boolean) {
  const f = focus.value
  const on = !f ? null : 'leg' in f ? [f.leg] : [f.stop, near(f.stop, 1)].filter(i => i > 0)
  legs?.focus(on)
  const lit = on && new Set([...on, ...on.map(i => near(i, -1)), ...(f && 'stop' in f ? [f.stop] : [])])
  pins.forEach((p, i) => p?.setOpacity(!lit || lit.has(i) ? 1 : 0.35))
  if (!lit || !move || !map) return
  const at = [...lit].flatMap(i => props.events[i]?.lat != null ? [[props.events[i].lat, props.events[i].lng] as [number, number]] : [])
  let [t, r, b, l] = props.fitPadding || EVEN
  // 小卡蓋住的地方不放站
  const h = card.value?.$el.offsetHeight || 0
  if (h && props.cardAt === 'top') t += h
  if (h && !props.cardAt) b = h + 56
  ;[t, r, b, l] = fitPaddingIn(map.getSize(), [t, r, b, l])
  const box = L.latLngBounds(at)
  if (on && legs) box.extend(legs.bounds(on))
  if (at.length) map.fitBounds(box, { paddingTopLeft: [l, t], paddingBottomRight: [r, b], maxZoom: 16 })
}
watch(focus, f => { emit('leg', f && 'leg' in f ? f.leg : null); void nextTick(() => paint(true)) })
let metro: MetroLayer | null = null
let resizeObserver: ResizeObserver | null = null


const render = (fit: boolean) => {
  if (!map || !layer) return
  legs?.cancel()
  notes.value = {}
  pins = []
  layer.clearLayers()
  const latlngs: L.LatLngExpression[] = []
  props.events.forEach((event, idx) => {
    if (event.lat == null || event.lng == null) return
    const latlng: L.LatLngExpression = [event.lat, event.lng]
    latlngs.push(latlng)
    const selected = idx === props.selectedIndex
    const bg = selected ? '#2E2C29' : categoryStyle(event.category).pin
    const icon = L.divIcon({
      className: 'trip-map-pin-wrap',
      html: `<div class="trip-map-pin${selected ? ' is-selected' : ''}" style="background:${bg}" aria-label="${escapeHtml(event.title)}">${idx + 1}</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    })
    pins[idx] = L.marker(latlng, { icon, zIndexOffset: selected ? 1000 : 0, title: event.title })
      .on('click', () => {
        const f = focus.value, on = !(f && 'stop' in f && f.stop === idx)
        focus.value = on ? { stop: idx } : null
        emit('select', idx, on)
      })
      .addTo(layer!)
  })
  metro?.hasRide(false)
  legs = drawLegLines(layer, props.events, '#2E2C29', { onRide: () => metro?.hasRide(true), onTap: i => { focus.value = { leg: i } }, onNote: (i, note) => { notes.value = { ...notes.value, [i]: note } } })
  paint(false)
  if (fit && latlngs.length > 0) {
    if (latlngs.length === 1) map.setView(latlngs[0], 15)
    else {
      const [t, r, b, l] = fitPaddingIn(map.getSize(), props.fitPadding || EVEN)
      map.fitBounds(L.latLngBounds(latlngs), { paddingTopLeft: [l, t], paddingBottomRight: [r, b] })
    }
  }
}

let baseLayers: L.Layer[] = []

onMounted(() => {
  if (!container.value) return
  map = L.map(container.value, { zoomControl: false }).setView([33.5902, 130.4207], 13)
  baseLayers = addBaseLayers(map, displayPrefs.mapStyle)
  metro = addMetroLayer(map)
  L.control.zoom({ position: 'bottomright' }).addTo(map)
  layer = L.layerGroup().addTo(map)
  map.on('click', () => { focus.value = null })
  render(true)
  resizeObserver = new ResizeObserver(() => map?.invalidateSize())
  resizeObserver.observe(container.value)
})

onBeforeUnmount(() => {
  legs?.cancel()
  resizeObserver?.disconnect()
  map?.remove()
  map = null
})

// 換天或行程內容變動時重新對焦；只換選取時不移動視角
// 使用者在「設定 → 顯示與語音」換地圖樣式時即時換底圖
watch(() => displayPrefs.mapStyle, (style) => {
  if (map) baseLayers = replaceBaseLayers(map, baseLayers, style)
})
watch(() => props.events, () => { focus.value = null; render(true) }, { deep: true })
watch(() => props.selectedIndex, i => {
  // 正在看某一站或某一段時，從清單、小卡換站也跟著換
  const f = focus.value
  if (f && !('stop' in f && f.stop === i)) focus.value = { stop: i }
  render(false)
  const ev = props.events[props.selectedIndex]
  if (map && !focus.value && ev?.lat != null && ev?.lng != null) map.panTo([ev.lat, ev.lng])
})

/** 外部呼叫：重新對焦全部點位 */
defineExpose({ fitAll: () => { focus.value = null; render(true) }, clearFocus: () => { focus.value = null } })
</script>

<style>
.trip-map-pin-wrap { background: transparent; border: none; }
.trip-map-pin {
  width: 32px; height: 32px; border-radius: 50%;
  border: 3px solid #fff; color: #fff;
  font-weight: 700; font-size: 13px; line-height: 26px; text-align: center;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.25);
  transition: transform 0.2s;
}
.trip-map-pin.is-selected { transform: scale(1.25); }
</style>
