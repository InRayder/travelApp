<template>
  <!-- 對票根：每人一支手機時各拿半張，兩支並排；共用一支時兩半一起出現。八秒就收起來 -->
  <div ref="panel" class="sg over" :style="{ zIndex }" role="dialog" aria-modal="true" aria-label="對票根" tabindex="-1" data-test="ticket" @keydown.esc="emit('close')">
    <template v-if="!left">
      <PhoneNeed :kind="b ? 'table' : 'own'" :note="b ? '你們兩個一起看' : '兩支手機並排靠在一起'" />
      <h2 class="text-2xl font-black">對票根</h2>
      <p class="leading-relaxed">{{ b ? `${day.names[a]}和${day.names[b]}的票根會一起出現八秒。` : '跟你挑的那個人站在一起，一個拿左半張、一個拿右半張。數到三，兩個人一起按。' }}看撕開的地方合不合，還有三條線接不接得起來。</p>
      <p class="font-bold">只有一次機會。</p>
      <div v-if="b" class="grid gap-2 mt-auto"><button type="button" class="btn" data-test="ticket-go" @click="go(true)">開始看</button><button type="button" class="btn line" @click="emit('close')">再想想</button></div>
      <div v-else class="grid gap-2 mt-auto"><div class="grid grid-cols-2 gap-2"><button type="button" class="btn" data-test="ticket-left" @click="go(true)">我放左邊</button><button type="button" class="btn" data-test="ticket-right" @click="go(false)">我放右邊</button></div><button type="button" class="btn line" @click="emit('close')">再想想</button></div>
    </template>
    <template v-else>
      <p class="text-xl font-black" role="status">還剩 {{ left }} 秒</p>
      <div class="flex-1 grid items-center" :class="b ? '' : 'full'"><svg v-if="b" viewBox="-6 -4 240 116" role="img" aria-label="兩張票根並排"><g v-html="halfTicket(true, of(a).e, of(a).l)"></g><g transform="translate(134 0)" v-html="halfTicket(false, of(b).e, of(b).l)"></g></svg>
        <svg v-else class="mine" :class="side ? 'l' : 'r'" :viewBox="side ? '-6 -2 114 112' : '-12 -2 114 112'" role="img" aria-label="你的半張票根" v-html="halfTicket(side, of(a).e, of(a).l)"></svg></div>
      <p>{{ b ? '撕開的地方合嗎？線接得起來嗎？' : `把手機的${side ? '右' : '左'}邊靠著對方的手機` }}</p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { boxOn, markSeen } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import PhoneNeed from './PhoneNeed.vue'
import { halfTicket } from './parts'

/** b 是共用一支手機（或範例行程）時的另一個人 */
const props = defineProps<{ day: SecretDay; a: string; b?: string }>()
const emit = defineEmits<{ close: []; done: [] }>()
const { zIndex } = useDynamicZIndex(ref(true))
const panel = ref<HTMLElement | null>(null), left = ref(0), side = ref(true)
const of = (u: string) => boxOn(props.day.date).hands[u].pin!
let timer = 0
const go = (l: boolean) => {
  side.value = l
  left.value = 8
  for (const u of [props.a, props.b]) if (u) markSeen(props.day.date, `tic-${u}`)
  timer = window.setInterval(() => { if (!--left.value) { clearInterval(timer); emit('done'); emit('close') } }, 1000)
}
onMounted(() => panel.value?.focus({ preventScroll: true }))
onBeforeUnmount(() => clearInterval(timer))
</script>

<style scoped>
/* 兩支手機的寬度不一樣，票根用固定的大小，才會一樣高 */
.sg.over > .full { align-self: center; width: 100vw; max-width: none; margin: 0 -16px; flex-shrink: 0; }
.mine { width: 285px; height: 280px; }
.mine.l { justify-self: end; }
.mine.r { justify-self: start; }
</style>
