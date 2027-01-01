<template>
  <!-- 大家一起投票：攻略頁上面那一條，和它打開的每一個畫面。手機、iPad、電腦共用 -->
  <VoteStrip @go="go" />
  <Teleport to="body">
    <VoteDeck v-if="cards.length" :cards="cards" :picks="picksOf(ideaPool.myId)" :wanted="wanted" @pick="(id, p) => vote(id, p)" @star="id => guard(() => setStar(id))" @done="finish" @close="cards = []" />
    <VoteResult v-if="resultOpen" @close="resultOpen = false" @decided="resultOpen = false; router.push('/')" />
    <VoteAsk :isOpen="!!askOpen" :nudge="askOpen === 'nudge'" @close="askOpen = ''" @sent="askOpen = ''" />
  </Teleport>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useVoteRound } from '../../composables/useVoteRound'
import { ideaPool, tallyOf } from '../../services/ideaPool'
import VoteAsk from './VoteAsk.vue'
import VoteDeck, { type VoteCard } from './VoteDeck.vue'
import VoteResult from './VoteResult.vue'
import VoteStrip, { type VoteGo } from './VoteStrip.vue'
import { useVote } from './useVote'
import { cardOf } from './voteCard'

const { store, open, mineLeft, picksOf, setStar, say } = useVoteRound(), { vote, guard } = useVote()
const route = useRoute(), router = useRouter()
/** 正在投的卡片：打開時排好就不動，不然一投票排名變了，卡片會跳走 */
const cards = ref<VoteCard[]>([]), resultOpen = ref(false), askOpen = ref<'' | 'ask' | 'nudge'>('')
const wanted = (id: string) => tallyOf(id).voters.filter(v => v.id !== ideaPool.myId).map(v => v.name)

function go(to: VoteGo) {
  if (to === 'deck') cards.value = (mineLeft.value.length ? mineLeft.value : open.value).map(cardOf)
  else if (to === 'result') resultOpen.value = true
  else if (to === 'trip') void router.push('/')
  else askOpen.value = to
}
function finish() { cards.value = []; say('投好了') }
watch(() => store.id, () => { cards.value = []; resultOpen.value = false; askOpen.value = '' })

// 從別的地方直接打開：/guides?vote=1 投票、?vote=result 看結果
function fromLink() {
  const v = route.query?.vote
  if (!v || !ideaPool.ready || ideaPool.tripId !== store.id) return
  if (open.value.length) go(v === 'result' ? 'result' : 'deck')
  const { vote: _v, ...query } = route.query
  void router.replace({ query })
}
onMounted(fromLink)
watch(() => [route.query?.vote, ideaPool.ready, open.value.length], fromLink)
defineExpose({ go })
</script>
