<template>
  <!-- 整趟的星星 -->
  <div class="flex flex-col gap-3" data-test="secret-rank">
    <p v-if="!list.length">第一天晚上結算後，星星會記在這裡。</p>
    <template v-else>
      <section class="box"><h2 class="text-xl font-black mb-3">整趟的星星</h2><ul class="lines"><li v-for="(p, i) in list" :key="p.uid"><i class="contents" v-html="doll(looks.get(p.uid) ?? i)"></i><span class="truncate font-bold">{{ p.name }}</span><span class="big">{{ p.n }} <span class="star">★</span></span><span class="track"><i :style="{ width: `${p.n / Math.max(1, list[0].n) * 100}%` }"></i></span></li></ul></section>
      <section v-if="over && prizes.length" class="night rounded-[18px] p-4" data-test="secret-awards"><h2 class="text-xl font-black">頒獎</h2><p v-for="a in prizes" :key="a.t" class="mt-1.5"><font-awesome-icon icon="fa-solid fa-trophy" class="text-[#F2C94C] mr-2" />{{ a.t }}：<b>{{ a.name }}</b></p></section>
      <p v-else class="text-[15px] text-[#6A645A]">最後一天結算後，這裡會頒獎。</p>
      <section v-for="d in done" :key="d.date" class="box"><h3 class="font-black">{{ +d.date.slice(5, 7) }}/{{ +d.date.slice(8) }} {{ modeName(d.mode) }}</h3><p v-for="u in d.players" :key="u" class="mt-1"><b>{{ d.names[u] }} {{ d.end!.stars[u] || 0 }}</b> <span class="text-sm text-[#6A645A]">{{ (d.end!.lines[u] || []).map(l => `${l.t} ${l.n}`).join('、') }}</span></p></section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { pastDays, secretTotals } from '../../services/secret'
import { awards, modeName } from '../../utils/secret'
import { doll } from './art'

defineProps<{ over: boolean }>()
const list = secretTotals, done = computed(() => pastDays().filter(d => d.end).reverse()), prizes = computed(() => awards(done.value))
/** 每個人最近一次穿的那一套 */
const looks = computed(() => new Map([...done.value].reverse().flatMap(d => d.players.map((u, i) => [u, i] as const))))
</script>
