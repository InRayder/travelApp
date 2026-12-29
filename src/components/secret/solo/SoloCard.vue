<template>
  <!-- 「今天」裡的入口。一個人時是主要的玩法，有旅伴時是一張小卡 -->
  <button type="button" class="night w-full rounded-[18px] px-4 py-3 flex items-center gap-3 text-left" data-test="solo-card" @click="emit('open')">
    <SoloWho :on="known" light :meet="!!g?.end" class="w-[52px] h-[60px] shrink-0" />
    <span class="flex-1 min-w-0"><b class="block text-lg leading-snug">昨天的旅人</b><span class="block text-[15px] opacity-85 leading-snug">{{ line }}</span></span>
    <span class="shrink-0 h-10 px-3.5 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold flex items-center">{{ !g ? '開始' : g.end ? '回來看' : '繼續' }}</span>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { soloAct, soloAlone, soloGame } from '../../../services/solo'
import type { Outfit } from '../../../utils/wardrobe'
import SoloWho from './SoloWho.vue'
import './solo.css'

const props = defineProps<{ now: Date }>()
const emit = defineEmits<{ open: [] }>()
const g = soloGame, known = computed<Outfit>(() => g.value?.end ? g.value.on : Object.fromEntries((g.value?.days || []).filter(d => d.done).flatMap(d => d.q).map(q => [q.s, q.a])))
const line = computed(() => {
  if (!g.value) return soloAlone.value ? '一個人的祕密行動。每一站收一封信，晚上猜他是誰。' : '今天自己走？一個人也能玩，旅伴看不到。'
  return ({ 去見他: '最後一晚，他來了。', 新的一天: '到第一個地方，就會收到信。', 有信: '有一封信還沒做完。', 猜猜他是誰: '天黑了，猜猜他是誰。' } as Record<string, string>)[soloAct(props.now)] || (g.value.end ? '走完了，郵票和明信片都在。' : '到下一個地方，就會收到信。')
})
</script>
