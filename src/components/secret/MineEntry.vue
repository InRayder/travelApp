<template>
  <!-- 我的本子、我的身分：按久一點才打開。一支手機輪流傳時先選是誰 -->
  <div class="grid gap-3">
    <template v-if="onePhone"><PhoneNeed kind="pass" note="選自己，看完蓋起來再傳" /><FacePick v-model="who" :people="playersOf(day)" label="換誰看" /></template>
    <LongPress class="w-full min-h-[60px] rounded-[18px] bg-[#2E2C29] text-white px-4 flex items-center gap-3 text-left" data-test="secret-mine" @open="open = true">
      <span class="flex-1 min-w-0"><b class="block truncate">{{ onePhone ? day.names[who] : '我' }}的{{ day.mode === 'script' ? '本子' : '身分' }}</b><small v-if="note" class="block opacity-85">{{ note }}</small></span><span class="shrink-0">按久一點打開</span>
    </LongPress>
    <BookSheet v-if="open && day.mode === 'script'" :day="day" :uid="who" @close="open = false" />
    <CaseSheet v-else-if="open" :day="day" :uid="who" @close="open = false" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onePhone, secret } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { foundBy, postLeft, prizes, quota, roleAt } from '../../utils/secretScript'
import BookSheet from './BookSheet.vue'
import CaseSheet from './CaseSheet.vue'
import FacePick from './FacePick.vue'
import LongPress from './LongPress.vue'
import PhoneNeed from './PhoneNeed.vue'
import { playersOf } from './players'

const props = defineProps<{ day: SecretDay }>()
const who = ref(onePhone.value ? props.day.players[0] : secret.uid), open = ref(false)
const note = computed(() => {
  const d = props.day
  if (d.mode !== 'script') return ''
  if (prizes(d).some(p => p.uid === who.value && !p.pub)) return '贏了一條線索，還沒看'
  const got = foundBy(d, who.value).length
  if (got) return `撿到 ${got} 章別人的本子`
  return quota(d) ? `還可以貼 ${Math.max(0, postLeft(d, roleAt(d, who.value)))} 句到案件板` : '第一章到了'
})
</script>
