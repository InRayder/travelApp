<template>
  <!-- 晚上：三封信湊起來，劃掉不是的，剩一個就是他。一晚可能猜兩樣 -->
  <div class="flex flex-col gap-3" data-test="solo-night">
    <h2 class="text-2xl font-black">{{ part.ask }}</h2>
    <p>{{ d.q.length > 1 ? `今晚猜兩樣，這是第 ${n + 1} 樣。` : '' }}三封信湊起來，只有一{{ part.one }}對得上。點一下劃掉不是的，再點一下拿回來。</p>
    <div class="grid gap-2"><p v-for="(c, k) in q.c" :key="c" class="rounded-xl bg-[#FFFDF6] border-[1.5px] border-[#E6DDC8] px-3.5 py-2 text-[18px] leading-relaxed [font-family:'LXGW_WenKai_TC',serif] font-bold"><small class="block text-[14px] text-[#A5312A]">第 {{ k + 1 }} 封</small>{{ part.clues[c].t }}</p></div>
    <div class="hats"><!-- eslint-disable vue/no-v-html -- App 自己畫的圖 -->
      <button v-for="o in q.o" :key="o" type="button" :class="q.x.includes(o) ? 'x' : left.length === 1 ? 'last' : ''" :aria-pressed="q.x.includes(o)" :aria-label="`劃掉${wearName(o)}`" :data-test="`solo-opt-${o}`" @click="cross(o)"><i class="block w-full" v-html="thumbOf(q.s, o)"></i><span>{{ wearName(o) }}</span></button>
      <!-- eslint-enable vue/no-v-html -->
    </div>
    <button type="button" class="btn" :disabled="left.length !== 1" data-test="solo-guess" @click="next">{{ left.length === 1 ? `就是${wearName(left[0])}` : `還剩 ${left.length} ${part.one}` }}</button>
    <button v-if="n" type="button" class="btn line" @click="n--">回去看上一樣</button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { soloPart } from '../../../data/soloClues'
import { guessSolo, touchSolo } from '../../../services/solo'
import type { SoloDay } from '../../../utils/solo'
import { thumbOf, wearName } from './soloArt'

const props = defineProps<{ d: SoloDay; now: Date }>()
const emit = defineEmits<{ done: []; step: [] }>()
const n = ref(0), q = computed(() => props.d.q[n.value]), part = computed(() => soloPart(q.value.s)), left = computed(() => q.value.o.filter(o => !q.value.x.includes(o)))
const cross = (o: string) => touchSolo(() => { const x = q.value.x; q.value.x = x.includes(o) ? x.filter(y => y !== o) : x.length < q.value.o.length - 1 ? [...x, o] : x })
function next() {
  if (n.value < props.d.q.length - 1) { n.value++; emit('step'); return }
  guessSolo(props.now)
  emit('done')
}
</script>
