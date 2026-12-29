<template>
  <div class="bg-gray-50 p-4 rounded-xl border border-gray-100">
    <label class="text-xs font-bold text-gray-500 block mb-2 flex justify-between">
      地點與連結 
      <a :href="tryUrl" target="_blank" rel="noopener" class="text-blue-500 hover:underline" data-test="try-map"><font-awesome-icon icon="fa-solid fa-map-location-dot" /> 試開地圖</a>
    </label>
    <input v-model="location" class="w-full bg-white p-2 rounded-lg outline-none text-sm mb-2" placeholder="地點描述 (e.g. 博多駅)">
    <div class="flex gap-2 mb-2">
      <input v-model="mapUrl" class="flex-1 bg-white p-2 rounded-lg outline-none text-xs text-blue-600" placeholder="地圖連結（Google、Naver、Kakao、Apple）">
      <button @click="parseMapUrl" class="bg-blue-100 text-blue-600 px-3 rounded-lg text-xs font-bold hover:bg-blue-200 transition-colors" title="從連結解析經緯度">
        <font-awesome-icon icon="fa-solid fa-location-crosshairs" />
      </button>
    </div>
    <input v-model="mapName" maxlength="120" class="w-full bg-white p-2 rounded-lg outline-none text-sm mb-1" placeholder="Google 地圖上的名稱（選填）" aria-label="Google 地圖上的名稱" data-test="map-name">
    <p class="text-[11px] text-gray-500 mb-2">導航先用地圖連結，再用這個名稱，都沒填才用上面的地點。經緯度只用來放圖釘。</p>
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
import { computed } from 'vue'
import { parseLatLngFromMapsUrl } from '../../utils/eventForm'
import { stopMapUrl } from '../../utils/mapLink'

const props = defineProps<{ title: string }>()

const location = defineModel<string>('location', { required: true })
const mapUrl = defineModel<string | undefined>('mapUrl')
const mapName = defineModel<string | undefined>('mapName')
const lat = defineModel<number | undefined>('lat')
const lng = defineModel<number | undefined>('lng')

/** 跟「導航」找的是同一個地方，存之前先看對不對 */
const tryUrl = computed(() => stopMapUrl({ title: props.title, location: location.value, mapUrl: mapUrl.value, mapName: mapName.value, lat: lat.value, lng: lng.value }))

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
