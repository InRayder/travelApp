<template>
  <div ref="container" class="w-full h-full relative z-0 isolate" role="img" :aria-label="label"></div>
</template>

<script setup lang="ts">
// 旅行護照的足跡地圖：每趟一種顏色的路線，點路線顯示是哪一趟
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
// @ts-ignore
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { addBaseLayers } from '../../utils/mapTiles'
import { useTripStore } from '../../stores/trip'
import { dayColor } from '../recap/recapColors'
import type { PassportEntry } from '../../utils/passport'

const props = defineProps<{ trips: Array<{ id: string; entry: PassportEntry }> }>()

const container = ref<HTMLElement | null>(null)
const store = useTripStore()
let map: L.Map | null = null
let layer: L.LayerGroup | null = null

const label = computed(() => `足跡地圖：${props.trips.length} 趟旅行`)
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

function render() {
  if (!map || !layer) return
  layer.clearLayers()
  const all: L.LatLngExpression[] = []
  props.trips.forEach(({ entry }, i) => {
    const color = dayColor(i)
    const line: L.LatLngExpression[] = entry.path.map(p => [p.lat, p.lng])
    const popup = `<b>${esc(entry.title)}</b><br>${esc(entry.start)}・${entry.days} 天`
    if (line.length > 1) L.polyline(line, { color, weight: 3, opacity: 0.85 }).bindPopup(popup).addTo(layer!)
    if (line.length) L.circleMarker(line[0], { radius: 6, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 }).bindPopup(popup).addTo(layer!)
    all.push(...line)
  })
  if (all.length) map.fitBounds(L.latLngBounds(all), { padding: [24, 24], maxZoom: 10 })
}

onMounted(() => {
  if (!container.value) return
  map = L.map(container.value, { zoomControl: false, attributionControl: true, worldCopyJump: true }).setView([25, 121], 3)
  addBaseLayers(map, store.settings.mapStyle)
  layer = L.layerGroup().addTo(map)
  render()
})
onBeforeUnmount(() => { map?.remove(); map = null })
watch(() => props.trips, render, { deep: true })
</script>
