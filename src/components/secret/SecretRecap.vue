<template>
  <!-- 旅程回顧裡的一段：有玩才出現，分享出去的回顧不會有這一段 -->
  <section v-if="secretOn && !askedToJoin && days.length" class="rounded-[18px] rc-card px-4 py-4" data-test="recap-secret">
    <h2 class="text-lg font-black">祕密行動</h2><p class="text-[13px] rc-muted">只有旅伴看得到，分享出去的回顧不會有這一段</p>
    <ul class="mt-2"><li v-for="d in days" :key="d.date" class="py-2.5 border-b rc-line last:border-0"><b>{{ +d.date.slice(5, 7) }}/{{ +d.date.slice(8) }} {{ dayTitle(d) }}</b>
      <p v-if="d.mode === 'spy'" class="text-sm rc-body">臥底是{{ d.names[d.end!.who[0]] }}：{{ d.end!.tasks[d.end!.who[0]] }}<span class="rc-muted">{{ d.end!.hit[d.end!.who[0]] ? '被抓到了' : '沒被抓到' }}</span></p>
      <p v-else-if="d.mode === 'pin'" class="text-sm rc-body">{{ won(d) ? '接頭成功了' : '接頭失敗了' }}，間諜是{{ d.end!.who.map(u => d.names[u]).join('和') }}</p>
      <p v-else-if="d.mode === 'bomb'" class="text-sm rc-body">{{ won(d) ? `炸彈拆掉了，還剩 ${d.boom!.l} 秒` : d.boom?.w ? '炸彈爆了，彩帶噴了滿桌' : '那天沒有拆' }}</p>
      <p v-else-if="d.mode !== 'all'" class="text-sm rc-body">{{ goesOn(d) ? '先答了檢查點，隔天接著玩' : crimeOf(d) ? won(d) ? '兇手被抓到了' : '兇手逃走了' : won(d) ? '找到真相了' : '真相差一點點' }}</p>
      <p v-else class="text-sm rc-body">{{ d.players.filter(u => d.end!.done[u]).length }} 個人完成任務，{{ d.players.filter(u => !d.end!.hit[u]).length }} 個人沒被猜中</p></li></ul>
    <p class="mt-2 text-sm"><b>整趟的星星</b>：{{ secretTotals.map(t => `${t.name} ${t.n}`).join('、') }}</p>
    <RouterLink :to="{ path: '/secret', query: { tab: 'plot' } }" class="mt-1 min-h-11 inline-flex items-center gap-1 text-sm font-bold rc-accent">看完整劇情和短片<font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[10px]" /></RouterLink>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { askedToJoin, pastDays, secretOn, secretTotals } from '../../services/secret'
import { dayTitle } from '../../utils/secret'
import { crimeOf } from '../../utils/secretCrime'
import { goesOn } from '../../utils/secretScript'
import { won } from './outcome'

const days = computed(() => pastDays().filter(d => d.end))
</script>
