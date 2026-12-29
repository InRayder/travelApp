<template>
  <!-- 走完拿到的：郵票小全張、海報、勳章 -->
  <div class="flex flex-col gap-3" data-test="solo-gifts">
    <h2 class="text-2xl font-black text-center">他留了東西給你</h2>
    <button type="button" class="solo-pic block w-full" :class="{ thump: fresh }" aria-label="放大郵票" data-test="solo-sheet" @click="big = 'sheet'" v-html="soloSheet(fact)"></button>
    <p>{{ fact.ok ? '每一樣都猜對，整套都有顏色。' : '沒猜到的只印一個顏色，整套還是給你。' }}左上角是這趟的星星。</p>
    <template v-if="fact.ok"><h3 class="mt-3 text-xl font-black">手繪海報</h3><button type="button" class="solo-pic block w-full" aria-label="放大海報" data-test="solo-poster" @click="big = 'poster'" v-html="soloPoster(fact)"></button></template>
    <p v-else class="text-[15px] opacity-80">每一晚都猜對，會多一張手繪海報。</p>
    <h3 class="mt-3 text-xl font-black">勳章</h3>
    <div class="grid grid-cols-2 gap-x-3 gap-y-4 text-center"><div v-for="b in badges" :key="b.id" :class="b.got ? '' : 'opacity-45'"><i class="block" v-html="b.svg"></i><small class="block text-[15px] leading-snug mt-1">{{ b.cond }}</small></div></div>
    <p class="text-[15px] opacity-80">{{ secret.kind === 'demo' ? '點一下放大，可以存成圖片。試玩的不會收進圖鑑。' : '點一下放大，可以存成圖片。之後在「旅行護照 → 圖鑑」都看得到。' }}</p>
    <AwardSheet v-if="big" :pic="soloAward(fact, big)" @close="big = ''" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import '@fontsource/lxgw-wenkai-tc/700.css'
import { achievementOf } from '../../../data/achievements'
import { secret } from '../../../services/secret'
import { badgeSvg } from '../../../utils/badgeSvg'
import { soloFactOf, soloHits, type SoloGame } from '../../../utils/solo'
import AwardSheet from '../award/AwardSheet.vue'
import { soloAward, soloPoster, soloSheet, type SoloPic } from './soloArt'

const props = defineProps<{ g: SoloGame; fresh?: boolean }>()
const big = ref<SoloPic | ''>(''), fact = computed(() => soloFactOf(props.g))
const badges = computed(() => { const h = soloHits(props.g); return (['yesterday', 'noskip', 'seethru', 'mailed'] as const).map(id => { const a = achievementOf(id)!; return { id, got: !!h[id], cond: a.cond, svg: badgeSvg({ id: `ach:${id}`, name: a.name, date: '' }) } }) })
</script>
