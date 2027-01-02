<template>
  <!-- 攻略裡的投票：想去、都可以、不想去；想去的可以再標成最想去。再按一次取消 -->
  <div class="flex flex-col gap-2" data-tour="votes" data-test="guide-votes">
    <PickButtons :mine="tally.mine" class="max-w-[420px]" @pick="toggle" />
    <button v-if="wants(tally.mine)" type="button" class="self-start min-h-11 px-3.5 rounded-2xl text-[15px] font-bold" :class="tally.mine === 'must' ? 'bg-[#FFE08A]' : 'bg-[#F3ECDA]'" :aria-pressed="tally.mine === 'must'" data-test="vote-must" @click.stop="star"><font-awesome-icon icon="fa-solid fa-star" class="mr-1.5" :class="tally.mine === 'must' ? 'text-[#8A6A00]' : 'text-[#A89F8A]'" />{{ tally.mine === 'must' ? '你最想去這裡' : '標成最想去' }}</button>
    <p v-if="lines.length" class="text-sm text-[#6A645A]" data-test="voters"><span v-for="l in lines" :key="l" class="block break-words">{{ l }}</span></p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useVoteRound } from '../../composables/useVoteRound'
import { tallyOf, wants, type Pick } from '../../services/ideaPool'
import PickButtons from './PickButtons.vue'
import { useVote } from './useVote'

const props = defineProps<{ poolId: string }>()
const tally = computed(() => tallyOf(props.poolId)), { setStar } = useVoteRound()
const { vote, guard } = useVote()
/** 標了最想去的人再按「想去」，也是取消 */
const toggle = (p: 'love' | 'ok' | 'no') => vote(props.poolId, (p === 'love' ? wants(tally.value.mine) : tally.value.mine === p) ? null : p as Pick)
const star = () => guard(() => setStar(props.poolId))
const lines = computed(() => {
  const t = tally.value, out: string[] = []
  if (t.voters.length) out.push(`想去：${t.voters.map(v => v.name + (v.pick === 'must' ? '（最想去）' : '')).join('、')}`)
  if (t.ok.length) out.push(`都可以：${t.ok.join('、')}`)
  if (t.no.length) out.push(`不想去：${t.no.join('、')}`)
  return out
})
</script>
