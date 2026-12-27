<template>
  <!-- 主畫面的阿琵：背景跟著地點、天氣和白天晚上換，也可以選衣櫃的背景 -->
  <span v-if="homeBack === 'wardrobe' && backdrop" class="relative block w-full h-full overflow-hidden" aria-hidden="true" data-test="nav-avatar" data-scene="wardrobe">
    <!-- eslint-disable-next-line vue/no-v-html -- 都是 App 自己畫的圖 -->
    <svg viewBox="41 0 280 280" class="absolute inset-0 w-full h-full" v-html="backdrop"></svg>
    <svg viewBox="18 -28 200 200" class="ap-scene relative block w-full h-full" v-html="doll || AP_LOST"></svg>
  </span>
  <svg v-else aria-hidden="true" viewBox="18 -28 200 200" class="ap-scene block w-full h-full" :style="{ background: look.bg }" data-test="nav-avatar" :data-scene="scene" :data-sky="sky" :data-night="night">
    <circle v-if="sky === 'clear' && !night" cx="176" cy="14" r="19" fill="#F6C945" />
    <template v-else-if="sky === 'clear'">
      <path d="M186-4a21 21 0 1 0 8 32a17 17 0 1 1-8-32z" fill="#F9E3A0" />
      <path d="M134-8v.1M146 28v.1M48-2v.1" stroke="#F9E3A0" stroke-width="6" stroke-linecap="round" />
    </template>
    <path v-else-if="sky === 'cloud'" class="cloud" d="M144 34a13 13 0 0 1 2-26 20 20 0 0 1 37-3 15 15 0 0 1 6 29z" :fill="night ? '#8C98B0' : '#FFFDF6'" />

    <path d="M10 150c60-10 150-10 214 0v30H10z" :fill="look.ground" />
    <g transform="translate(153 97)" v-html="AVATAR_PLACES[scene]"></g>
    <path v-if="sky === 'rain'" d="M112-16v120" stroke="#7B4A3A" stroke-width="6" />
    <g v-html="(sky === 'rain' ? dollInRain : doll) || AP_LOST"></g>

    <g v-if="sky === 'rain'">
      <path d="M22 18C30-22 72-30 112-30s82 8 90 48c-10-8-22-8-30 0-10-9-22-9-30 0-10-9-50-9-60 0-8-9-20-9-30 0-8-8-20-8-30 0z" fill="#D64045" />
      <path d="M82 18c2-26 14-46 30-48 16 2 28 22 30 48-10-9-50-9-60 0z" fill="#E8696B" />
    </g>
    <path v-if="sky === 'rain'" class="fall" d="M30 40l-3 13M212 30l-3 13M164 38l-3 13M36 100l-3 13" stroke="#E4F1F7" stroke-width="5" stroke-linecap="round" />
    <path v-else-if="sky === 'snow'" class="fall slow" d="M36-6v.1M74-14v.1M130-4v.1M164 14v.1M204 0v.1M32 78v.1M152 108v.1M208 112v.1M178 44v.1" stroke="#FFFDF6" stroke-width="10" stroke-linecap="round" />
  </svg>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTripStore } from '../../stores/trip'
import { actual } from '../../services/actual'
import { fetchDayWeather, type DayWeather } from '../../services/weather'
import { homeBack } from '../../services/homeBack'
import { avatarPlace, skyOf } from '../../utils/navAvatar'
import { localIsoDate } from '../../utils/today'
import { useHomeApei } from '../../composables/useHomeApei'
import { AP_LOST } from '../mascot/apei'
import '../mascot/mascot.css'
import { AVATAR_PLACES } from './avatarArt'

const store = useTripStore()
const { doll, dollInRain, backdrop } = useHomeApei()
const now = ref(new Date())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => { now.value = new Date() }, 60_000) })
onBeforeUnmount(() => clearInterval(timer))

const place = computed(() => avatarPlace(store.startDate, store.days, actual.tripId === store.id ? actual.stops : {}, now.value))
const scene = computed(() => place.value.scene)

// 天氣每小時重查一次（weather.ts 有快取，和今天頁共用）
const weather = ref<DayWeather | null>(null)
const spotKey = computed(() => place.value.spot ? `${place.value.spot.lat},${place.value.spot.lng}` : '')
const hour = computed(() => `${localIsoDate(now.value)} ${now.value.getHours()}`)
watch([spotKey, hour], async ([key, h], old) => {
  if (key !== old?.[0]) weather.value = null
  if (!key) return
  const [lat, lng] = key.split(',').map(Number)
  const result = await fetchDayWeather(lat, lng, h.slice(0, 10))
  if (spotKey.value === key && hour.value === h) weather.value = result
}, { immediate: true })

const sky = computed(() => skyOf(weather.value))
const night = computed(() => { const h = now.value.getHours(); return h >= 18 || h < 5 })
const look = computed(() => ({
  bg: night.value ? '#3B4A73' : { clear: '#BFE0EC', cloud: '#A9BFCB', rain: '#7C9DB2', snow: '#A9C1D3' }[sky.value],
  ground: sky.value === 'snow' ? '#F4F7F8' : scene.value === 'sea' ? '#5FA8C4' : night.value ? '#5F7F6B' : '#A9C48F',
}))
</script>

<style scoped>
.cloud { animation: cloud 7s ease-in-out infinite alternate; }
.fall { animation: fall 1s ease-in-out infinite; }
.slow { animation-duration: 4.5s; }
@keyframes cloud { from { transform: translateX(-7px) } to { transform: translateX(7px) } }
@keyframes fall { 0% { opacity: 0; transform: translateY(-12px) } 30%, 70% { opacity: 1 } 100% { opacity: 0; transform: translateY(20px) } }
</style>
