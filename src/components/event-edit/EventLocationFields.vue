<template>
  <div class="bg-gray-50 p-4 rounded-xl border border-gray-100">
    <label class="text-xs font-bold text-gray-500 block mb-2 flex justify-between">
      地點與連結 
      <a :href="getGoogleMapSearchLink(title)" target="_blank" class="text-blue-500 hover:underline"><font-awesome-icon icon="fa-solid fa-map-location-dot" /> Check Map</a>
    </label>
    <input v-model="location" class="w-full bg-white p-2 rounded-lg outline-none text-sm mb-2" placeholder="地點描述 (e.g. 博多駅)">
    <div class="flex gap-2 mb-2">
      <input v-model="mapUrl" class="flex-1 bg-white p-2 rounded-lg outline-none text-xs text-blue-600" placeholder="Google Maps 連結 (e.g. https://maps.app.goo.gl/...)">
      <button @click="parseMapUrl" class="bg-blue-100 text-blue-600 px-3 rounded-lg text-xs font-bold hover:bg-blue-200 transition-colors" title="從連結解析經緯度">
        <font-awesome-icon icon="fa-solid fa-location-crosshairs" />
      </button>
    </div>
    <div class="flex gap-2">
      <div class="flex-1">
        <label class="text-[10px] font-bold text-gray-400 block mb-1">緯度 (Lat)</label>
        <input v-model.number="lat" type="number" step="0.000001" class="w-full bg-white p-2 rounded-lg outline-none text-xs font-mono" placeholder="33.5902">
      </div>
      <div class="flex-1">
        <label class="text-[10px] font-bold text-gray-400 block mb-1">經度 (Lng)</label>
        <input v-model.number="lng" type="number" step="0.000001" class="w-full bg-white p-2 rounded-lg outline-none text-xs font-mono" placeholder="130.4207">
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getGoogleMapSearchLink, parseLatLngFromMapsUrl } from '../../utils/eventForm'

defineProps<{ title: string }>()

const location = defineModel<string>('location', { required: true })
const mapUrl = defineModel<string | undefined>('mapUrl')
const lat = defineModel<number | undefined>('lat')
const lng = defineModel<number | undefined>('lng')

const parseMapUrl = () => {
  if (!mapUrl.value) return
  const coords = parseLatLngFromMapsUrl(mapUrl.value)
  if (!coords) {
    alert('無法從連結中解析出經緯度，請確認連結格式 (需包含 @lat,lng 或 !3d...!4d...)')
    return
  }
  lat.value = coords.lat
  lng.value = coords.lng
}
</script>
