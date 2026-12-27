<template>
  <div ref="box" class="guide-map w-full h-full" role="region" aria-label="攻略地圖"></div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { GuideItem } from '../../../composables/useGuidePlan'
import { displayPrefs } from '../../../services/displayPrefs'
import { escapeHtml } from '../../../utils/escapeHtml'
import { addBaseLayers, replaceBaseLayers } from '../../../utils/mapTiles'

const props = defineProps<{ items: GuideItem[]; selected: string }>()
const emit = defineEmits<{ select: [key: string] }>()
const box = ref<HTMLElement | null>(null)
let map: L.Map | null = null, layer: L.LayerGroup | null = null, base: L.Layer[] = [], ro: ResizeObserver | null = null

const at = (g: GuideItem): L.LatLngTuple => [g.point!.lat, g.point!.lng]
const short = (s: string) => s.length > 8 ? `${s.slice(0, 7)}…` : s

/** 名牌會疊在一起的收成一個，選到的那個留著名字 */
function draw() {
  if (!map || !layer) return
  layer.clearLayers()
  const groups: { x: number; y: number; list: GuideItem[] }[] = []
  for (const g of [...props.items].sort((a, b) => +(b.key === props.selected) - +(a.key === props.selected))) {
    const p = map.latLngToLayerPoint(at(g))
    const near = groups.find(q => Math.abs(q.x - p.x) < 92 && Math.abs(q.y - p.y) < 40)
    if (near) near.list.push(g)
    else groups.push({ x: p.x, y: p.y, list: [g] })
  }
  for (const { list } of groups) {
    const g = list[0], on = g.key === props.selected, more = list.length - 1
    const icon = L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="guide-pin${on ? ' is-on' : ''}">${escapeHtml(short(g.key))}${more ? `<b>+${more}</b>` : ''}</div>` })
    L.marker(at(g), { icon, title: list.map(x => x.key).join('、'), zIndexOffset: on ? 1000 : 0 }).on('click', () => {
      emit('select', g.key)
      if (!more || !map) return
      const b = L.latLngBounds(list.map(at))
      // 位置完全一樣的，放再大也分不開
      if (!b.getSouthWest().equals(b.getNorthEast(), 1e-4)) map.fitBounds(b, { paddingTopLeft: [70, 90], paddingBottomRight: [70, 60], maxZoom: 17 })
    }).addTo(layer)
  }
}
function fitAll() {
  if (!map) return
  map.invalidateSize()
  if (props.items.length === 1) map.setView(at(props.items[0]), 13)
  else if (props.items.length) map.fitBounds(L.latLngBounds(props.items.map(at)), { paddingTopLeft: [56, 86], paddingBottomRight: [56, 50], maxZoom: 15 })
}

onMounted(() => {
  if (!box.value) return
  map = L.map(box.value, { zoomControl: false }).setView([33.59, 130.42], 10)
  base = addBaseLayers(map, displayPrefs.mapStyle)
  L.control.zoom({ position: 'bottomright' }).addTo(map)
  layer = L.layerGroup().addTo(map)
  map.on('zoomend', draw)
  fitAll()
  draw()
  ro = new ResizeObserver(() => map?.invalidateSize())
  ro.observe(box.value)
})
onBeforeUnmount(() => { ro?.disconnect(); map?.remove(); map = null })
watch(() => displayPrefs.mapStyle, s => { if (map) base = replaceBaseLayers(map, base, s) })
// 換分頁、找到新位置才重新對焦；投票、改筆記不動
watch(() => props.items.map(g => `${g.key}|${g.point!.lat}|${g.point!.lng}`).join(), () => { fitAll(); draw() })
watch(() => props.selected, k => {
  draw()
  const g = props.items.find(x => x.key === k)
  if (g && map) map.panTo(at(g))
})
defineExpose({ fitAll })
</script>

<style>
.guide-pin {
  position: absolute; transform: translate(-50%, -50%); display: flex; align-items: center; gap: 5px; min-height: 34px; padding: 0 11px;
  border: 2px solid #fff; border-radius: 17px; background: #2E2C29; color: #fff; font: 700 14px/1 inherit; font-family: inherit; white-space: nowrap; box-shadow: 0 2px 8px rgba(0, 0, 0, .3);
}
.guide-pin b { font-weight: 900; color: #F6D36A; }
.guide-pin.is-on { background: #E6B422; color: #2E2C29; }
.guide-pin.is-on b { color: #2E2C29; }
</style>
