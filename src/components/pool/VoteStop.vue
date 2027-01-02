<template>
  <!-- 行程上投票選的站：誰想去，點了可以改變主意 -->
  <template v-if="g && poolVisible && tally.voters.length">
    <component :is="store.canEditTrip ? 'button' : 'div'" v-bind="store.canEditTrip ? { type: 'button' } : {}" class="w-full min-h-11 px-3 py-1.5 rounded-[13px] bg-[#FBF1D3] flex items-center gap-2 text-left text-[14px]" data-test="stop-votes" @click="store.canEditTrip && (sheet = true)">
      <VoterFaces :poolId="g.poolId" /><span class="flex-1 min-w-0 break-words">{{ tally.voters.map(v => v.name).join('、') }}想去{{ tally.no.length ? `，${tally.no.join('、')}不想去` : '' }}</span><b v-if="store.canEditTrip" class="shrink-0 underline">改</b>
    </component>
    <Teleport to="body"><TodaySheet :isOpen="sheet" :title="`不去${g.key}了？`" scope="all" data-test="mind-sheet" @close="sheet = false">
      <p class="mb-3 text-[15px] text-[#625C52]">{{ others.length ? `${others.join('、')}想去，拿掉後跟大家說一聲。` : '拿掉後跟大家說一聲。' }}票都會留著。</p>
      <button type="button" class="w-full min-h-[54px] rounded-[17px] bg-[#E6B422] text-[17px] font-black" data-test="mind-swap" @click="away(true)">拿掉，換一個</button>
      <button type="button" class="mt-2 w-full min-h-[54px] rounded-[17px] bg-[#F3ECDA] text-[17px] font-black" data-test="mind-drop" @click="away(false)">拿掉就好</button>
      <button type="button" class="mt-2 w-full min-h-[54px] rounded-[17px] bg-[#F3ECDA] text-[17px] font-black" @click="sheet = false">還是要去</button>
    </TodaySheet></Teleport>
  </template>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useVoteRound } from '../../composables/useVoteRound'
import { shareText } from '../../services/aiInviteLink'
import { ideaPool, poolVisible, tallyOf } from '../../services/ideaPool'
import type { Event } from '../../stores/types'
import VoterFaces from '../phone/guides/VoterFaces.vue'
import TodaySheet from '../today/TodaySheet.vue'

const props = defineProps<{ event: Event }>()
const { store, items, drop, say } = useVoteRound(), router = useRouter()
const g = computed(() => items.value.find(x => x.stops.some(s => s.event.id && s.event.id === props.event.id)))
const tally = computed(() => tallyOf(g.value?.poolId || ''))
const others = computed(() => tally.value.voters.filter(v => v.id !== ideaPool.myId).map(v => v.name))
const sheet = ref(false)
async function away(again: boolean) {
  sheet.value = false
  const gone = drop(props.event, again)
  if (!gone) return
  if (again) void router.push({ path: '/guides', query: { vote: 'result' } })
  const how = await shareText('改變主意', `「${store.title || '這趟旅行'}」${gone.key}先不去了${again ? '，正在換一個' : ''}`).catch(() => 'cancelled')
  if (how === 'copied') say(`拿掉${gone.key}了，要說的話也複製好了`)
}
</script>
