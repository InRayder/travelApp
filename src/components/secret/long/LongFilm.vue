<template>
  <!-- 整個畫面的影片：上面是畫，下面是字幕 -->
  <Teleport to="body">
    <div ref="box" class="fixed inset-0 bg-[#0B1220] text-[#FFF6DF] flex flex-col outline-none" :style="{ zIndex }" role="dialog" aria-modal="true" :aria-label="label" tabindex="-1" data-test="long-film" @keydown.esc="finish">
      <canvas ref="cv" class="absolute inset-0 w-full h-full" aria-hidden="true"></canvas>
      <div class="relative flex justify-end gap-2 px-3 pt-[max(10px,env(safe-area-inset-top))]">
        <button type="button" class="min-h-11 px-4 rounded-full bg-black/45 font-bold" @click="toggleMute">{{ mute ? '開聲音' : '關聲音' }}</button>
        <button ref="skip" type="button" class="min-h-11 px-4 rounded-full bg-black/45 font-bold" data-test="long-film-skip" @click="finish">跳過</button>
      </div>
      <p class="absolute inset-x-5 top-[82%] text-center text-balance leading-relaxed text-[clamp(20px,5.6vw,30px)] [font-family:'LXGW_WenKai_TC',serif]" :style="{ opacity: shown }" aria-live="polite">{{ cap }}</p>
      <div class="absolute inset-x-0 bottom-0 h-1 bg-white/15"><i ref="bar" class="block h-full bg-[#F2B91D]"></i></div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { LongPlay } from '../../../../shared/longBook'
import { useDynamicZIndex } from '../../../composables/useZIndex'
import { mute, toggleMute } from '../sound'
import { artOf, back, frame, lengthOf, ready, reelImages, reelText } from './film/engine'
import { playMusic, type Playing } from './film/music'
import { filmFor } from './film'

/** id：open 開場、c0 到 c5 每一章、win 和 lose 結尾 */
const props = defineProps<{ book: LongPlay; id: string; label: string }>()
const emit = defineEmits<{ done: [] }>()
const { zIndex } = useDynamicZIndex(ref(true))
const box = ref<HTMLElement | null>(null), cv = ref<HTMLCanvasElement | null>(null), skip = ref<HTMLElement | null>(null), bar = ref<HTMLElement | null>(null), cap = ref(''), shown = ref(0)
const film = filmFor(props.book), T = lengthOf(film, props.id), still = matchMedia('(prefers-reduced-motion: reduce)').matches
let raf = 0, live = true, song: Playing | null = null
const fit = () => { const c = cv.value; if (!c) return; const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); c.width = r.width * d; c.height = r.height * d }
/** 不想看動畫的人：每個鏡頭只給最後那一格 */
function stillAt(t: number): number {
  let a = 0
  for (const s of film.reels[props.id].s) { if (t < a + s.d) return a + Math.min(s.d - .6, Math.max(t - a, .6)); a += s.d }
  return t
}
function finish() { if (!live) return; stop(); emit('done') }
function stop() { live = false; cancelAnimationFrame(raf); song?.stop(); song = null; removeEventListener('resize', fit) }
onBeforeUnmount(stop)
watch(mute, off => song?.mute(off))
onMounted(async () => {
  skip.value?.focus({ preventScroll: true })
  fit()
  addEventListener('resize', fit)
  // 音樂要在按下去的時候開始，手機才放得出來；圖和字最多等兩秒
  const images = reelImages(film, props.id).map(artOf), first = film.reels[props.id].s[0], need = [artOf(back(first)), ...(first.who ? [] : images.slice(1, 2))]
  void document.fonts?.load("20px 'LXGW WenKai TC'", reelText(film, props.id)).catch(() => undefined)
  if (!need.every(ready)) await Promise.race([Promise.all(need.map(m => m.decode().catch(() => undefined))), new Promise(r => setTimeout(r, 2000))])
  const g = cv.value?.getContext('2d')
  if (!live || !g) return
  song = playMusic(film, props.id, mute.value)
  const t0 = performance.now()
  const tick = (now: number) => {
    if (!live) return
    const t = Math.max(0, (now - t0) / 1000)
    if (t >= T) return finish()
    const [text, a] = frame(g, cv.value!.width, cv.value!.height, film, props.id, still ? stillAt(t) : t)
    cap.value = text
    shown.value = a
    if (bar.value) bar.value.style.width = `${t / T * 100}%`
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
})
</script>
