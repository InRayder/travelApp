<template>
  <!-- 不用照片和感應的三種：走了多遠、丟硬幣走路、說一句話 -->
  <div class="flex flex-col gap-3" data-test="solo-word">
    <h2 class="text-2xl font-black">{{ task.n }}</h2>
    <template v-if="l.k === 'far' && gap">
      <p>從{{ gap.at }}到這裡，直線有多遠？</p>
      <p class="text-center text-4xl font-black tabular-nums" aria-live="polite">{{ kmText(km) }}</p>
      <input v-model.number="bar" type="range" min="0" max="100" class="w-full h-12 accent-[#E6B422]" aria-label="猜多遠" :aria-valuetext="kmText(km)" :disabled="open" data-test="solo-far">
      <div class="flex justify-between text-sm text-[#6A645A]"><span>{{ kmText(MIN) }}</span><span>{{ kmText(MAX) }}</span></div>
      <button v-if="!open" type="button" class="btn" data-test="solo-far-ok" @click="open = true">差不多就這麼遠</button>
      <template v-else><p class="note y">答案是 {{ kmText(gap.km) }}。{{ close ? '好準，拿 2 顆星。' : '拿 1 顆星，差三成以內有 2 顆。' }}</p><button type="button" class="btn" data-test="solo-done" @click="emit('done', close ? 2 : 1, { km: gap.km })">收好，繼續走</button></template>
    </template>
    <template v-else-if="l.k === 'coin'">
      <p>走到下一個路口就丟一次，總共三次。人頭就右轉，數字就左轉。不好走的路就直走。</p>
      <div class="flex justify-center gap-4 py-3"><i v-for="i in 3" :key="i" class="coin" :class="{ on: toss.length >= i }">{{ toss[i - 1] || '？' }}</i></div>
      <button v-if="toss.length < 3" type="button" class="btn" data-test="solo-toss" @click="flip">丟第 {{ toss.length + 1 }} 次</button>
      <template v-if="toss.length"><p class="text-center text-lg font-bold">{{ toss[toss.length - 1] === '人' ? '往右轉' : '往左轉' }}</p></template>
      <template v-if="toss.length === 3"><label class="grid gap-1 font-bold">走到了哪裡？<input v-model="text" maxlength="16" class="font-normal min-h-12 rounded-xl border-2 border-[#E6DDC8] bg-white px-3" placeholder="例如：一間賣舊書的小店" data-test="solo-text"></label><button type="button" class="btn" data-test="solo-done" @click="emit('done', 2, { t: text.trim() })">走到了，拿 2 顆星</button></template>
      <p class="text-[15px] text-[#6A645A]">過馬路先看車，手機收起來再走。</p>
    </template>
    <template v-else>
      <p class="box text-lg font-bold">{{ SOLO_SAYS[l.n] || SOLO_SAYS[0] }}</p>
      <label class="grid gap-1 font-bold">他跟你說了什麼？<input v-model="text" maxlength="16" class="font-normal min-h-12 rounded-xl border-2 border-[#E6DDC8] bg-white px-3" placeholder="可以不寫，會放在明信片上" data-test="solo-text"></label>
      <button type="button" class="btn" data-test="solo-done" @click="emit('done', 2, { t: text.trim() })">說了，拿 2 顆星</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { SOLO_SAYS, soloTask } from '../../../data/soloClues'
import { kmText, type SoloDone, type SoloLetter, type Spot } from '../../../utils/solo'
import { beep } from '../sound'

const props = defineProps<{ l: SoloLetter; gap: { from: Spot; to: Spot; km: number; at: string } | null }>()
const emit = defineEmits<{ done: [star: number, r: SoloDone] }>()
const task = soloTask(props.l.k), text = ref(''), toss = ref<string[]>([]), open = ref(false)
/** 滑桿一格是固定的倍數，近的地方才拉得準 */
const MIN = .3, MAX = 100, bar = ref(35), km = computed(() => MIN * (MAX / MIN) ** (bar.value / 100))
const close = computed(() => !!props.gap && Math.abs(km.value / props.gap.km - 1) <= .3)
function flip() { toss.value.push(Math.random() < .5 ? '人' : '數'); beep(1175, .2) }
</script>
