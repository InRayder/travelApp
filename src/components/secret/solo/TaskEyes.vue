<template>
  <!-- 閉眼三十秒：按住時全黑，不顯示秒數 -->
  <div class="flex flex-col gap-3" data-test="solo-eyes">
    <template v-if="!ms">
      <h2 class="text-2xl font-black">閉眼三十秒</h2>
      <p>找地方坐好，東西收好。按住下面，閉上眼睛數。覺得三十秒到了就放開。</p>
      <button type="button" class="eyes" :class="{ in: down }" data-test="solo-hold" @pointerdown="start" @pointerup="up" @pointercancel="t0 = 0; down = false" @contextmenu.prevent @keydown.space.prevent="!$event.repeat && start()" @keyup.space.prevent="up">
        <svg viewBox="0 0 120 120" aria-hidden="true"><path d="M20 58q40 34 80 0M30 72l-9 12M52 80l-4 14M74 79l5 14M93 70l10 11" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" /></svg>
        <b>{{ down ? '數到 30 就放開' : '按住，閉上眼睛' }}</b><span>{{ down ? '' : '聽聽旁邊有什麼聲音' }}</span>
      </button>
      <p v-if="early" class="note n">放得太快了，再按住一次。</p>
    </template>
    <template v-else>
      <h2 class="text-2xl font-black">{{ off <= 3000 ? '好準！' : off <= 8000 ? '很接近了' : ms < 30000 ? '放得有點早' : '多休息了一下' }}</h2>
      <p class="note y">你數了 {{ (ms / 1000).toFixed(1) }} 秒，拿 {{ off <= 3000 ? 2 : 1 }} 顆星。{{ off <= 3000 ? '' : '差 3 秒以內有 2 顆。' }}</p>
      <p><b class="block text-lg">剛剛聽到什麼？</b>最多挑三個，會寫在今晚的明信片上。</p>
      <div class="flex flex-wrap gap-2"><button v-for="(t, i) in SOLO_SOUNDS" :key="t" type="button" class="min-h-12 px-4 rounded-2xl border-2" :class="snd.includes(i) ? 'border-[#E6B422] bg-[#FBF0CB]' : 'border-[#E6DDC8] bg-white'" :aria-pressed="snd.includes(i)" @click="snd = snd.includes(i) ? snd.filter(x => x !== i) : [...snd, i].slice(-3)">{{ t }}</button></div>
      <button type="button" class="btn" :disabled="!snd.length" data-test="solo-done" @click="emit('done', off <= 3000 ? 2 : 1, { ms, snd })">收好，繼續走</button>
      <button type="button" class="btn line" @click="ms = 0">再數一次</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { SOLO_SOUNDS } from '../../../data/soloClues'
import type { SoloDone } from '../../../utils/solo'
import { beep } from '../sound'

const emit = defineEmits<{ done: [star: number, r: SoloDone] }>()
const ms = ref(0), down = ref(false), early = ref(false), snd = ref<number[]>([]), off = computed(() => Math.abs(ms.value - 30000))
let t0 = 0
function start(e?: PointerEvent) {
  try { if (e) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* 抓不住也能玩 */ }
  t0 = performance.now(); down.value = true; early.value = false
}
function up() {
  if (!t0) return
  const n = Math.round(performance.now() - t0)
  t0 = 0; down.value = false
  if (n < 5000) { early.value = true; return }
  ms.value = n
  beep(784, .5)
}
</script>
