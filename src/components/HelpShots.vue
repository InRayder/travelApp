<template>
  <!-- 使用說明的配圖：手機看手機畫面，電腦和 iPad 看電腦畫面 -->
  <div class="mt-3 md:grid md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-4 md:items-start" data-test="help-shots" :data-device="device">
    <div>
      <button v-if="!failed" type="button" class="relative block w-full aspect-[5/4] overflow-hidden rounded-2xl border border-[#DDD3BB] bg-[#F1EDE2]" aria-label="看整張圖" data-test="help-shot" @click="big = true">
        <span class="absolute block" :style="{ width: pc(crop.zoom), left: pc(crop.left), top: pc(crop.top / WINDOW_RATIO) }">
          <img :src="src" :alt="shot.text" class="block w-full" :style="{ aspectRatio: String(1 / SHOT_RATIO[device]) }" decoding="async" @error="failed = true" />
          <span class="ring" :style="ring" aria-hidden="true"><b>{{ at + 1 }}</b></span>
        </span>
      </button>
      <p v-else class="rounded-2xl bg-[#F3ECD9] px-4 py-3 text-[13px] text-[#5A5348]" data-test="help-shot-failed">現在沒網路，圖先看不到。照著步驟做也可以。</p>
      <button v-if="shots.length > 1" type="button" class="mt-2 h-11 w-full rounded-xl bg-[#2E2C29] text-white text-sm font-bold" data-test="help-shot-next" @click="at = (at + 1) % shots.length">{{ at < shots.length - 1 ? '下一步' : '從頭看' }}</button>
    </div>

    <ol class="mt-2 md:mt-0 flex flex-col gap-0.5">
      <li v-for="(s, i) in shots" :key="i">
        <button type="button" class="w-full min-h-11 px-2 py-1.5 rounded-xl flex items-center gap-2.5 text-left text-[15px] leading-snug" :class="i === at ? 'bg-[#F6EFD9] font-bold' : ''" :aria-current="i === at ? 'step' : undefined" :data-test="`help-shot-step-${i}`" @click="at = i">
          <span class="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-[13px] font-black" :class="i === at ? 'bg-[#C8372F] text-white' : 'bg-[#E4DAC0] text-[#2E2C29]'">{{ i + 1 }}</span>
          <span>{{ s.text }}</span>
        </button>
      </li>
    </ol>

    <Teleport to="body">
      <div v-if="big" ref="panel" role="dialog" aria-modal="true" :aria-label="shot.text" tabindex="-1" class="fixed inset-0 z-[80] bg-[#1F1D1B]/90 flex flex-col items-center justify-center gap-3 p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] outline-none" data-test="help-shot-big" @click.self="big = false">
        <div class="relative" :style="{ width: `min(100%, calc((100dvh - 9rem) / ${SHOT_RATIO[device]}))` }">
          <img :src="src" :alt="shot.text" class="block w-full rounded-xl" />
          <span class="ring" :style="ring" aria-hidden="true"><b>{{ at + 1 }}</b></span>
        </div>
        <div class="w-full max-w-xl flex items-center gap-3 text-white">
          <p class="flex-1 text-[15px] leading-snug font-bold">{{ at + 1 }}. {{ shot.text }}</p>
          <button type="button" class="shrink-0 h-11 px-5 rounded-full bg-white text-[#2E2C29] text-sm font-bold" data-test="help-shot-close" @click="big = false">關掉</button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { cropFor, SHOT_RATIO, WINDOW_RATIO, type HelpShot, type ShotDevice } from '../data/helpShots'
import { useLayoutMode } from '../composables/useLayoutMode'

const props = defineProps<{ guide: Record<ShotDevice, HelpShot[]> }>()
const { isPhone } = useLayoutMode()
const device = computed<ShotDevice>(() => isPhone.value ? 'phone' : 'desktop')
const shots = computed(() => props.guide[device.value])
const at = ref(0), big = ref(false), failed = ref(false), panel = ref<HTMLElement>()
// 轉向、改視窗大小會換一組圖，步驟數也可能不同
watch(device, () => { at.value = 0; big.value = false })
const shot = computed(() => shots.value[at.value])
const src = computed(() => `${import.meta.env.BASE_URL}help/${shot.value.img}.webp`)
watch(src, () => { failed.value = false })

const pc = (v: number) => `${v * 100}%`
const crop = computed(() => cropFor(shot.value.mark, device.value))
const ring = computed(() => { const [x, y, w, h] = shot.value.mark; return { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` } })

// 打開大圖時焦點移進去，Esc 關掉，關掉後回到原本的按鈕
let from: HTMLElement | null = null
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') big.value = false
  if (e.key === 'Tab') { e.preventDefault(); panel.value?.querySelector('button')?.focus() }
}
watch(big, async on => {
  if (on) {
    from = document.activeElement as HTMLElement
    window.addEventListener('keydown', onKey)
    await nextTick()
    panel.value?.focus()
  } else {
    window.removeEventListener('keydown', onKey)
    from?.focus()
  }
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<style scoped>
.ring { position: absolute; margin: -4px; padding: 4px; box-sizing: content-box; border-radius: 12px; box-shadow: 0 0 0 3px #C8372F, 0 0 0 5px #fff, 0 0 0 7px #0003; }
.ring b { position: absolute; left: -6px; top: -14px; width: 24px; height: 24px; display: grid; place-items: center; border: 2px solid #fff; border-radius: 50%; background: #C8372F; color: #fff; font-size: 13px; line-height: 1; box-sizing: content-box; }
</style>
