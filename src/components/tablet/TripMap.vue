<template>
  <div ref="container" class="trip-map w-full h-full" role="region" aria-label="行程地圖"></div>
</template>

<script setup lang="ts">
import { displayPrefs } from '../../services/displayPrefs'
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
// @ts-ignore
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { addBaseLayers, replaceBaseLayers } from '../../utils/mapTiles'
import { drawLegLines } from '../../utils/legLines'
import { addMetroLayer, type MetroLayer } from '../../utils/metroLayer'
import { escapeHtml } from '../../utils/escapeHtml'
import type { Event } from '../../stores/trip.ts'
import { categoryStyle } from './categoryStyle'

const props = defineProps<{
  events: Event[]
  selectedIndex: number
  /** 對焦時預留的邊距 [上, 右, 下, 左]，避免點位被浮動面板蓋住 */
  fitPadding?: [number, number, number, number]
}>()
const emit = defineEmits<{ (e: 'select', index: number): void }>()

const container = ref<HTMLElement | null>(null)
let map: L.Map | null = null
let layer: L.LayerGroup | null = null
let cancelLegs = () => {}
let metro: MetroLayer | null = null
let resizeObserver: ResizeObserver | null = null


const render = (fit: boolean) => {
  if (!map || !layer) return
  cancelLegs()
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
    L.marker(latlng, { icon, zIndexOffset: selected ? 1000 : 0, title: event.title })
      .on('click', () => emit('select', idx))
      .addTo(layer!)
  })
  metro?.hasRide(false)
  cancelLegs = drawLegLines(layer, props.events, '#2E2C29', () => metro?.hasRide(true))
  if (fit && latlngs.length > 0) {
    if (latlngs.length === 1) map.setView(latlngs[0], 15)
    else {
      const [t, r, b, l] = props.fitPadding || [40, 40, 40, 40]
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
  render(true)
  resizeObserver = new ResizeObserver(() => map?.invalidateSize())
  resizeObserver.observe(container.value)
})

onBeforeUnmount(() => {
  cancelLegs()
  resizeObserver?.disconnect()
  map?.remove()
  map = null
})

// 換天或行程內容變動時重新對焦；只換選取時不移動視角
// 使用者在「設定 → 顯示與語音」換地圖樣式時即時換底圖
watch(() => displayPrefs.mapStyle, (style) => {
  if (map) baseLayers = replaceBaseLayers(map, baseLayers, style)
})
watch(() => props.events, () => render(true), { deep: true })
watch(() => props.selectedIndex, () => {
  render(false)
  const ev = props.events[props.selectedIndex]
  if (map && ev?.lat != null && ev?.lng != null) map.panTo([ev.lat, ev.lng])
})

/** 外部呼叫：重新對焦全部點位 */
defineExpose({ fitAll: () => render(true) })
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
