<template>
  <!-- 玩完拿到的：郵票小全張，和一張海報 -->
  <div class="flow" data-test="long-awards">
    <p>六張郵票收齊，有 {{ n }} 張是「全對」。{{ chapterSix ? '' : '第六章要拿到好結局，才算全對。' }}</p>
    <button type="button" aria-label="放大郵票" data-test="long-award-sheet" @click="big = 'sheet'"><LongArt :fact="fact" kind="sheet" /></button>
    <h2 class="mt-4">{{ six ? '精美版海報' : '一般版海報' }}</h2>
    <p>{{ six ? '六章都完美，這張手繪海報是你們的。' : '六章都全對，會換成手繪的精美版。' }}</p>
    <button type="button" aria-label="放大海報" data-test="long-award-poster" @click="big = six ? 'fancy' : 'plain'"><LongArt :fact="fact" :kind="six ? 'fancy' : 'plain'" /></button>
    <p class="text-[15px] opacity-80">{{ secret.kind === 'demo' ? '點一下放大，可以存成圖片。試玩的不會收進圖鑑。' : '點一下放大，可以存成圖片。之後在「旅行護照 → 圖鑑 → 海報」都看得到。' }}</p>
    <AwardSheet v-if="big" :long="{ fact, kind: big }" @close="big = ''" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { secret } from '../../../services/secret'
import type { LongFact } from '../../../utils/secretAward'
import AwardSheet from '../award/AwardSheet.vue'
import LongArt from './LongArt.vue'
import { allSix, type LongPic } from './art'

const props = defineProps<{ fact: LongFact; /** 第六章全對 */ chapterSix: boolean }>()
const big = ref<LongPic | ''>(''), n = computed(() => props.fact.got.filter(x => x === 2).length), six = computed(() => allSix(props.fact))
</script>
