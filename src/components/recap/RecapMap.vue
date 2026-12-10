<template>
  <div ref="container" class="w-full h-full relative z-0 isolate" role="img" :aria-label="label"></div>
</template>

<script setup lang="ts">
// 旅程回顧的足跡地圖：每天一種顏色的路線與編號，點一站顯示那站的名字與讚雷
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
// @ts-ignore
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { addBaseLayers } from '../../utils/mapTiles'
import { useTripStore } from '../../stores/trip'
import type { RecapDay, RecapSpot } from '../../utils/recap'
import { dayColor } from './recapColors'

const props = defineProps<{ days: RecapDay[]; spots: RecapSpot[] }>()

const container = ref<HTMLElement | null>(null)
const store = useTripStore()
let map: L.Map | null = null
let layer: L.LayerGroup | null = null

const label = computed(() => `足跡地圖：${props.days.length} 天、${props.days.reduce((s, d) => s + d.stops.filter(x => x.lat != null).length, 0)} 個地點`)
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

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
        .bindPopup(`<b>Day ${d.index + 1}</b>　${esc(s.title)}${rating}`)
        .addTo(layer!)
      all.push([s.lat!, s.lng!])
    })
  })
  if (all.length) map.fitBounds(L.latLngBounds(all), { padding: [24, 24], maxZoom: 13 })
}

onMounted(() => {
  if (!container.value) return
  map = L.map(container.value, { zoomControl: false, attributionControl: true }).setView([33.59, 130.42], 9)
  addBaseLayers(map, store.settings.mapStyle)
  layer = L.layerGroup().addTo(map)
  render()
})
onBeforeUnmount(() => { map?.remove(); map = null })
watch(() => [props.days, props.spots], render, { deep: true })
</script>
