<template>
  <!-- 猜完：影子多一樣有顏色的東西，說明為什麼 -->
  <div class="flex flex-col gap-3 text-center" data-test="solo-reveal">
    <h2 class="text-2xl font-black">{{ q.won ? `猜對了，是${wearName(q.a)}！` : `可惜，是${wearName(q.a)}` }}</h2>
    <SoloWho :key="n" :on="known" :fresh="q.s" light class="h-[230px]" />
    <section class="box text-left !text-[#2E2C29]"><b>為什麼是{{ wearName(q.a) }}</b><p v-for="t in whyOf(q, wearName)" :key="t">{{ t }}</p></section>
    <p>{{ q.won ? '拿 3 顆星。' : '還是拿 1 顆星。' }}</p>
    <button type="button" class="btn" data-test="solo-next" @click="n < d.q.length - 1 ? n++ : emit('done')">{{ n < d.q.length - 1 ? '看下一樣' : '看今天的明信片' }}</button>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { whyOf, type SoloDay, type SoloGame } from '../../../utils/solo'
import type { Outfit } from '../../../utils/wardrobe'
import { beep } from '../sound'
import SoloWho from './SoloWho.vue'
import { wearName } from './soloArt'

const props = defineProps<{ g: SoloGame; d: SoloDay }>()
const emit = defineEmits<{ done: [] }>()
const n = ref(0), q = computed(() => props.d.q[n.value])
const known = computed<Outfit>(() => Object.fromEntries([...props.g.days.filter(x => x.done && x !== props.d).flatMap(x => x.q), ...props.d.q.slice(0, n.value + 1)].map(x => [x.s, x.a])))
const ring = () => { beep(q.value.won ? 784 : 330, .3); if (q.value.won) setTimeout(() => beep(1175, .5), 180) }
onMounted(ring)
watch(n, ring)
</script>
