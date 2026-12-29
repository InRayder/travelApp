<template>
  <!-- 第幾封信：先拆，再看他想請你做什麼 -->
  <div class="flex flex-col gap-3" data-test="solo-letter">
    <h2 class="text-2xl font-black">第 {{ i + 1 }} 封信</h2>
    <SoloEnvelope v-if="!l.seen" :key="i" :note="l.at ? `${l.at}的信` : `第 ${i + 1} 封信`" @open="open" />
    <template v-else>
      <div class="paperbox" data-test="solo-paper"><p v-for="(t, k) in letterText(d, i)" :key="k">{{ t }}</p><p class="by">昨天的旅人</p></div>
      <section class="box text-left !text-[#2E2C29]"><small class="font-bold text-[#A5312A]">他想請你做一件事</small><h3 class="text-xl font-black">{{ soloTask(l.k).n }}</h3><p>{{ soloTask(l.k).d }}</p></section>
      <button type="button" class="btn" data-test="solo-do" @click="emit('go')">現在做</button>
      <template v-if="over"><button type="button" class="btn line" data-test="solo-later" @click="emit('later')">等一下再做</button></template>
      <template v-else>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" class="btn line" :disabled="d.swap >= MAX_SWAP" data-test="solo-swap" @click="swapTask(i, now)">換一個</button>
          <button type="button" class="btn line" data-test="solo-skip" @click="skip">{{ sure ? '確定跳過' : '這站跳過' }}</button>
        </div>
        <p class="text-[15px] opacity-80">今天還能換 {{ MAX_SWAP - d.swap }} 次。跳過沒有星星，信還是你的。</p>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { soloTask } from '../../../data/soloClues'
import { finishTask, swapTask, touchSolo } from '../../../services/solo'
import { MAX_SWAP, letterText, type SoloDay } from '../../../utils/solo'
import SoloEnvelope from './SoloEnvelope.vue'

/** over：在別的頁面跳出來的，只給「現在做」和「等一下」 */
const props = defineProps<{ d: SoloDay; i: number; now: Date; over?: boolean }>()
const emit = defineEmits<{ go: []; later: []; skipped: [] }>()
const l = computed(() => props.d.l[props.i]), sure = ref(false)
const open = () => touchSolo(() => { l.value.seen = true })
function skip() {
  if (!sure.value) { sure.value = true; return }
  finishTask(props.i, props.now, 0)
  emit('skipped')
}
</script>
