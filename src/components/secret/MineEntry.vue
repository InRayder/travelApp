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
import { crimeOf, extras, myClues, unasked, waitsFor } from '../../utils/secretCrime'
import { chapters, foundBy, postLeft, prizes, quota, roleAt } from '../../utils/secretScript'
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
  if (crimeOf(d)) {
    const mine = myClues(d, who.value).filter(e => unasked(d).includes(e)).length
    return d.shown.includes('v') ? '開會了，東西都攤開了' : waitsFor(d, who.value).length ? '有人拿東西來問你' : mine ? `撿到 ${mine} 件東西，還沒拿去問人` : extras(d, who.value).length ? '有一次追問還沒用' : `看到第${'一二三四'[chapters(d).length - 1]}章`
  }
  if (prizes(d).some(p => p.uid === who.value && !p.pub)) return '贏了一條線索，還沒看'
  const got = foundBy(d, who.value).length
  if (got) return `撿到 ${got} 章別人的本子`
  return quota(d) ? `還可以貼 ${Math.max(0, postLeft(d, roleAt(d, who.value)))} 句到案件板` : '第一章到了'
})
</script>
