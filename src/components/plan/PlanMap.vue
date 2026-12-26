<template>
  <div class="relative isolate overflow-hidden bg-[#DCE8EC]"><div ref="el" class="absolute inset-0" role="region" :aria-label="label"></div></div>
</template>

<script setup lang="ts">
/** 規劃用的地圖：站的編號或哪一帶的名字、一天一條線，阿琵站在選的那一站 */
import { displayPrefs } from '../../services/displayPrefs'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import '../mascot/mascot.css'
import { dollInner } from '../mascot/doll'
import { escapeHtml } from '../../utils/escapeHtml'
import { addBaseLayers, replaceBaseLayers } from '../../utils/mapTiles'
import { addMetroLayer } from '../../utils/metroLayer'
import type { Point } from '../../utils/stepPlan'

export interface MapPin extends Point { id: string; text: string; color: string; n?: string; on?: boolean; home?: boolean; click?: boolean }
export interface MapLine { color: string; points: Point[] }
const props = defineProps<{ pins: MapPin[]; lines?: MapLine[]; /** 阿琵站在哪一站 */ apei?: string; label: string }>()
const emit = defineEmits<{ select: [id: string] }>()

const el = ref<HTMLElement | null>(null)
let map: L.Map | null = null, layer: L.LayerGroup | null = null, base: L.Layer[] = [], ro: ResizeObserver | null = null
let fitted = ''

const DOT = 26, H = 26
const textWidth = (t: string) => [...t].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 13 : 7.5), 0) + 16

/** 名字放在點的右、左、下、上，選不會擠在一起的；都擠就先不顯示，放大就看得到 */
function places(): (null | [number, number])[] {
  const size = map!.getSize()
  const at = props.pins.map(p => map!.latLngToContainerPoint([p.lat, p.lng]))
  const taken = at.map(p => [p.x - DOT / 2, p.y - DOT / 2, DOT, DOT])
  const i = props.pins.findIndex(p => p.id === props.apei)
  if (i >= 0) taken.push([at[i].x - 30, at[i].y - 76, 60, 64])
  const order = props.pins.map((_, k) => k).sort((a, b) => Number(!!props.pins[b].on) - Number(!!props.pins[a].on))
  const out: (null | [number, number])[] = props.pins.map(() => null)
  for (const k of order) {
    const p = props.pins[k], { x, y } = at[k], w = textWidth(p.text), r = DOT / 2 + 3
    if (!p.text) continue
    const spot = ([[x + r, y - H / 2], [x - r - w, y - H / 2], [x - w / 2, y + r], [x - w / 2, y - r - H]] as [number, number][]).find(([a, b], n) =>
      (p.on && n === 2 && y + r + H <= size.y) || (a >= 4 && b >= 4 && a + w <= size.x - 4 && b + H <= size.y - 22 && taken.every(t => a >= t[0] + t[2] || t[0] >= a + w || b >= t[1] + t[3] || t[1] >= b + H)))
    if (!spot) continue
    taken.push([spot[0], spot[1], w, H])
    out[k] = [spot[0] - x, spot[1] - y]
  }
  return out
}

function draw() {
  if (!map || !layer) return
  layer.clearLayers()
  for (const l of props.lines || []) {
    if (l.points.length > 1) L.polyline(l.points.map(p => [p.lat, p.lng] as [number, number]), { color: l.color, weight: 4, dashArray: '2 9', lineCap: 'round', interactive: false }).addTo(layer)
  }
  const spots = places()
  props.pins.forEach((p, i) => {
    const s = spots[i]
    const name = s ? `<span class="plan-pin-name${p.on ? ' is-on' : ''}" style="left:${s[0]}px;top:${s[1]}px;width:${textWidth(p.text)}px">${escapeHtml(p.text)}</span>` : ''
    const html = `<span class="plan-pin-dot${p.home ? ' is-home' : ''}" style="background:${p.color}">${escapeHtml(p.n || '')}</span>${name}`
    const m = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: 'plan-pin', html, iconSize: [0, 0] }), title: p.text, interactive: !!p.click, keyboard: !!p.click, zIndexOffset: p.on ? 900 : 0 })
    if (p.click) m.on('click', () => emit('select', p.id))
    m.addTo(layer!)
  })
  const a = props.pins.find(p => p.id === props.apei)
  if (a) L.marker([a.lat, a.lng], { icon: L.divIcon({ className: 'plan-pin', html: `<span class="plan-apei ap-scene"><svg viewBox="0 0 76 88" aria-hidden="true"><path d="M30 74l8 12 8-12z" fill="#fff"/><circle cx="38" cy="38" r="36" fill="#A9D3DD" stroke="#fff" stroke-width="3"/><g transform="translate(3 5) scale(.32)">${dollInner({}, true)}</g></svg></span>`, iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: 1000 }).addTo(layer)
}

const fit = () => {
  if (!map || !props.pins.length) return
  const { x, y } = map.getSize()
  if (!x || !y) return
  if (props.pins.length === 1) map.setView([props.pins[0].lat, props.pins[0].lng], 13, { animate: false })
  else map.fitBounds(L.latLngBounds(props.pins.map(p => [p.lat, p.lng] as [number, number])), { paddingTopLeft: [Math.min(70, x * .14), props.apei ? 84 : 36], paddingBottomRight: [Math.min(90, x * .2), 40], maxZoom: 15, animate: false })
}
/** 站有變才重新對準；只是選了別站就不動視角 */
const refresh = () => {
  const key = JSON.stringify(props.pins.map(p => [p.id, p.lat, p.lng]))
  if (key !== fitted) { fitted = key; fit() }
  draw()
}

onMounted(() => {
  if (!el.value) return
  map = L.map(el.value, { zoomControl: false }).setView([33.59, 130.42], 11)
  base = addBaseLayers(map, displayPrefs.mapStyle)
  addMetroLayer(map)
  L.control.zoom({ position: 'topright' }).addTo(map)
  layer = L.layerGroup().addTo(map)
  refresh()
  map.on('zoomend moveend', draw)
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => { map?.invalidateSize({ animate: false }); fit(); draw() })
    ro.observe(el.value)
  }
})
onBeforeUnmount(() => { ro?.disconnect(); map?.remove(); map = null })
watch(() => displayPrefs.mapStyle, s => { if (map) base = replaceBaseLayers(map, base, s) })
watch(() => [props.pins, props.lines, props.apei], refresh, { deep: true })
</script>

<style>
.plan-pin { background: none; border: 0; }
.plan-pin-dot { position: absolute; left: -13px; top: -13px; width: 26px; height: 26px; border-radius: 50%; border: 3px solid #fff; color: #fff; font: 700 12px/20px 'Noto Sans TC', sans-serif; text-align: center; box-shadow: 0 1px 4px rgba(46, 44, 41, .35); }
.plan-pin-dot.is-home { border-radius: 7px; transform: scale(.85); }
.plan-pin-name { position: absolute; height: 26px; border-radius: 9px; border: 1px solid #D8CFB6; background: #fff; color: #2E2C29; font: 700 13px/24px 'Noto Sans TC', sans-serif; text-align: center; white-space: nowrap; overflow: hidden; }
.plan-pin-name.is-on { background: #2E2C29; border-color: #2E2C29; color: #fff; }
.plan-apei { position: absolute; left: -30px; top: -80px; width: 60px; pointer-events: none; }
.plan-apei svg { display: block; width: 60px; height: auto; overflow: visible; }
</style>
