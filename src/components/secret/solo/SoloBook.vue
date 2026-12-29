<template>
  <!-- 翻以前的：短片、每天的明信片和三封信 -->
  <div class="flex flex-col gap-4" data-test="solo-book">
    <SoloFilm v-if="film" again @done="film = false" />
    <template v-else>
      <h2 class="text-2xl font-black">翻以前的信</h2>
      <button type="button" class="night rounded-[18px] min-h-[60px] px-4 flex items-center gap-3 text-left" @click="film = true"><font-awesome-icon icon="fa-solid fa-play" class="text-[#F2C94C]" /><b>開場短片</b></button>
      <details v-if="g.mail && g.mailed" class="fold"><summary>上一趟寫給自己的信</summary><div class="paperbox mt-2"><p class="whitespace-pre-line [overflow-wrap:anywhere]">{{ g.mail.t }}</p></div></details>
      <section v-for="d in days" :key="d.d" class="flex flex-col gap-2">
        <h3 class="text-lg font-black">{{ +d.d.slice(5, 7) }}/{{ +d.d.slice(8) }}</h3>
        <SoloPostcard :g="g" :d="d" />
        <details class="fold"><summary>這天的三封信和答案</summary><div class="grid gap-2 mt-2"><div v-for="i in 3" :key="i" class="paperbox"><p v-for="(t, k) in letterText(d, i - 1)" :key="k">{{ t }}</p></div><div v-for="q in d.q" :key="q.s"><b>{{ soloPart(q.s).ask }}{{ wearName(q.a) }}，{{ q.won ? '猜對了' : '沒猜到' }}</b><p v-for="t in whyOf(q, wearName)" :key="t">{{ t }}</p></div></div></details>
      </section>
      <p v-if="!days.length">猜完第一晚，那天的信和明信片會收在這裡。</p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { soloPart } from '../../../data/soloClues'
import { letterText, whyOf, type SoloGame } from '../../../utils/solo'
import SoloFilm from './SoloFilm.vue'
import SoloPostcard from './SoloPostcard.vue'
import { wearName } from './soloArt'

const props = defineProps<{ g: SoloGame }>()
const film = ref(false), days = computed(() => props.g.days.filter(d => d.done).reverse())
</script>
