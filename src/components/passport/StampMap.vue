<template>
  <div ref="container" class="w-full h-full relative z-0 isolate" role="application" :aria-label="pick ? '地圖：點一下標出拍攝地點' : `印章地圖：${stamps?.length || 0} 顆印章`" data-test="stamp-map"></div>
</template>

<script setup lang="ts">
// 印章地圖：pick 是點地圖標地點；沒有 pick 時把印章放在拍攝的地方，點了打開那顆
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
// @ts-ignore
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { addBaseLayers } from '../../utils/mapTiles'
import { useTripStore } from '../../stores/trip'
import type { Stamp } from '../../services/stampBox'

type Spot = { lat: number; lng: number }
const props = defineProps<{ pick?: boolean; at?: Spot | null; near?: Spot[]; stamps?: Stamp[] }>()
const emit = defineEmits<{ (e: 'pick', p: Spot): void; (e: 'open', id: string): void }>()

const container = ref<HTMLElement | null>(null)
const store = useTripStore()
let map: L.Map | null = null
let layer: L.LayerGroup | null = null

const PIN = '<svg viewBox="0 0 32 42" width="32" height="42" aria-hidden="true"><path d="M16 41C6 28 2 22 2 15a14 14 0 0 1 28 0c0 7-4 13-14 26z" fill="#B5302A" stroke="#fff" stroke-width="2"/><circle cx="16" cy="15" r="5" fill="#fff"/></svg>'

function render() {
  if (!map || !layer) return
  layer.clearLayers()
  if (props.pick) {
    if (!props.at) return
    const pin = L.marker([props.at.lat, props.at.lng], { draggable: true, keyboard: false, icon: L.divIcon({ className: '', html: PIN, iconSize: [32, 42], iconAnchor: [16, 41] }) }).addTo(layer)
    pin.on('dragend', () => choose(pin.getLatLng()))
    return
  }
  for (const s of props.stamps || []) {
    if (!s.place) continue
    const img = document.createElement('img')
    img.src = s.image
    img.alt = ''
    img.className = 'w-14 h-14 rounded-full bg-white shadow-md object-contain p-0.5'
    L.marker([s.place.lat, s.place.lng], { alt: s.name || s.place.name || '印章', icon: L.divIcon({ className: '', html: img, iconSize: [56, 56], iconAnchor: [28, 28] }) })
      .on('click', () => emit('open', s.id)).addTo(layer)
  }
}
function choose(p: L.LatLng) {
  const w = p.wrap()
  emit('pick', { lat: +w.lat.toFixed(6), lng: +w.lng.toFixed(6) })
}
function fit() {
  if (!map) return
  const spots = props.pick ? (props.at ? [props.at] : props.near || []) : (props.stamps || []).flatMap(s => (s.place ? [s.place] : []))
  if (spots.length) map.fitBounds(L.latLngBounds(spots.map(p => [p.lat, p.lng] as [number, number])), { padding: [36, 36], maxZoom: props.pick ? 15 : 12 })
}

onMounted(() => {
  if (!container.value) return
  map = L.map(container.value, { zoomControl: true, attributionControl: true, worldCopyJump: true }).setView([35, 135], 4)
  addBaseLayers(map, store.settings.mapStyle)
  layer = L.layerGroup().addTo(map)
  if (props.pick) map.on('click', (e: L.LeafletMouseEvent) => choose(e.latlng))
  render()
  fit()
})
onBeforeUnmount(() => { map?.remove(); map = null })
watch(() => props.at, render)
watch(() => props.stamps, () => { render(); fit() })
</script>
