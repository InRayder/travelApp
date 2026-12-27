<template>
  <section ref="el" class="rounded-[20px] bg-white border border-[#EEE8D8] p-4 min-w-0" data-test="takeout-wallpaper">
    <h2 class="flex items-center gap-2.5 text-lg font-black">
      <span class="w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 bg-[#FBE0D6] text-[#9A3B1E]"><font-awesome-icon icon="fa-solid fa-image" /></span>每日桌布
    </h2>
    <p class="mt-2 text-sm leading-relaxed text-[#6E695F]">把一天的行程放到鎖定畫面，不用解鎖就看得到。</p>

    <div v-if="store.days.length" class="mt-3 flex flex-wrap gap-2" role="group" aria-label="桌布要哪一天">
      <button
        v-for="(_, i) in store.days" :key="i" type="button" class="h-10 px-3 rounded-xl text-sm font-bold border"
        :class="i === day ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#E4DCC6]'"
        :aria-pressed="i === day" :data-test="`wallpaper-day-${i}`" @click="day = i"
      >{{ dayLabel(store.startDate, i) }}</button>
    </div>
    <div class="mt-3 grid grid-cols-3 rounded-xl bg-[#F1ECDD] p-1 text-sm font-bold" role="group" aria-label="桌布款式">
      <button v-for="s in WALLPAPERS" :key="s.id" type="button" class="h-10 rounded-lg" :class="style === s.id ? 'bg-white shadow-sm' : 'text-[#6E695F]'" :aria-pressed="style === s.id" :data-test="`wallpaper-${s.id}`" @click="pick(s.id)">{{ s.name }}</button>
    </div>

    <div class="relative mt-4 mx-auto w-[220px] max-w-full rounded-[28px] overflow-hidden bg-[#EFE8D6] shadow-md" :style="{ aspectRatio: `${size.w} / ${size.h}` }" :aria-busy="!shot">
      <img v-if="shot" :src="shot.url" :alt="`${dayLabel(store.startDate, day)}的桌布預覽`" class="absolute inset-0 w-full h-full" data-test="wallpaper-preview">
      <!-- 模擬鎖定畫面的時鐘，不會存進圖裡 -->
      <div v-if="shot" class="absolute inset-x-0 top-[10%] text-center text-white font-bold text-[52px] leading-none" aria-hidden="true">7:30</div>
      <div v-else class="absolute inset-0 flex items-center justify-center px-4 text-center text-sm text-[#6E695F]">{{ failed ? '畫不出來，請換一天或重新打開這頁' : '正在畫…' }}</div>
    </div>

    <button type="button" class="mt-4 w-full min-h-12 px-4 rounded-[14px] flex items-center justify-center gap-2 text-[15px] font-extrabold bg-[#E6B422] text-[#2E2C29] disabled:opacity-50" :disabled="!shot" data-test="wallpaper-save" @click="save">
      <font-awesome-icon icon="fa-solid fa-download" />存成桌布
    </button>
    <p class="mt-2 text-sm leading-relaxed text-[#6E695F]" data-test="wallpaper-how">{{ HOW[device] }}</p>
    <p class="mt-1 text-sm leading-relaxed text-[#6E695F]">只放時間和站名，最多 6 站。住宿、確認碼和備註不會放。行程改了要重新存一張。</p>
    <WallpaperDaily v-if="auth.configured" :look="style" :size="size" />
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useOnScreen } from '../../composables/useOnScreen'
import { deviceKind } from '../../services/calendarFeed'
import { homeOutfit } from '../../services/wardrobe'
import { useAuthStore } from '../../stores/auth'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { dayArea } from '../../utils/dayLabel'
import { downloadFiles, shareFiles } from '../../utils/shareFiles'
import { dayLabel } from '../../utils/takeout'
import { tripPhase } from '../../utils/today'
import { WALLPAPERS, wallpaperData, wallpaperSize, type WallpaperStyle } from '../../utils/wallpaper'
import WallpaperDaily from './WallpaperDaily.vue'

const HOW = {
  iphone: '在分享選單選「儲存影像」，再到「照片」打開它，按分享 →「作為背景圖片」。',
  android: '圖會存到「下載」。到相簿打開它，從選單設成鎖定畫面的桌布。',
  computer: '圖是手機的大小，存好後傳到手機再設成桌布。用手機打開這頁會照那支手機的螢幕做。',
}
const KEY = 'easy_trip_wallpaper_v1'
const read = (): WallpaperStyle => { try { return WALLPAPERS.find(s => s.id === localStorage.getItem(KEY))?.id || 'collage' } catch { return 'collage' } }

const auth = useAuthStore(), store = useTripStore(), tripList = useTripListStore(), notify = useNotificationStore()
const device = deviceKind()
const size = wallpaperSize(window.screen.width, window.screen.height, window.devicePixelRatio)
const style = ref<WallpaperStyle>(read())
function pick(id: WallpaperStyle) {
  style.value = id
  try { localStorage.setItem(KEY, id) } catch { /* 存不下就這次有效 */ }
}

const phase = tripPhase(store.startDate, store.days.length, new Date())
const day = ref(phase.phase === 'during' ? phase.dayIndex : 0)
watch(() => tripList.activeTripId, () => { day.value = 0 })
watch(() => store.days.length, n => { if (day.value >= n) day.value = Math.max(0, n - 1) })
const data = computed(() => wallpaperData(store.days[day.value], day.value, dayArea(store.days[day.value])))

/** 捲到才畫：字型和圖都不小 */
const el = ref<HTMLElement | null>(null), seen = useOnScreen(el)
const shot = shallowRef<{ url: string; file: File } | null>(null)
const failed = ref(false)
let turn = 0
function clear() { if (shot.value) URL.revokeObjectURL(shot.value.url); shot.value = null }
watch([() => JSON.stringify([data.value, homeOutfit.value]), style, seen], async (now, before) => {
  if (!seen.value || (shot.value && now[0] === before?.[0] && now[1] === before?.[1])) return
  const mine = ++turn
  clear()
  failed.value = false
  try {
    const { drawWallpaper } = await import('./wallpaperDraw')
    const canvas = await drawWallpaper(style.value, data.value, homeOutfit.value, size.w, size.h)
    const blob = await new Promise<Blob | null>(ok => canvas.toBlob(ok, 'image/png'))
    if (mine !== turn) return
    if (!blob) throw new Error('沒有產生圖片')
    const name = `easy-trip-day${day.value + 1}.png`
    shot.value = { url: URL.createObjectURL(blob), file: new File([blob], name, { type: 'image/png' }) }
  } catch (e) {
    console.warn('[wallpaper]', e)
    if (mine === turn) failed.value = true
  }
}, { immediate: true, flush: 'post' })
onBeforeUnmount(() => { turn++; clear() })

async function save() {
  if (!shot.value) return
  // Android 的分享選單沒有「存到相簿」，直接下載
  if (device !== 'iphone') { downloadFiles([shot.value.file]); notify.add('桌布存好了', 'success'); return }
  const error = await shareFiles([shot.value.file], '每日桌布')
  if (error) notify.add(error, 'error')
}
</script>
