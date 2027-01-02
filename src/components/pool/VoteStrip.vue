<template>
  <!-- 攻略頁最上面那一條：現在輪到誰、下一步按哪裡。一次只有一個主要按鈕 -->
  <section v-if="say" class="rounded-[20px] bg-[#FBE7A8] px-4 py-3.5" data-tour="votes" data-test="vote-strip" :data-state="state">
    <h2 class="text-[18px] leading-snug font-black break-words">{{ say.title }}</h2>
    <p class="text-[14.5px] text-[#564A23]">{{ say.text }}</p>
    <div v-if="['mine', 'wait', 'ready'].includes(state) && voters.length > 1" class="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5" data-test="vote-progress">
      <span v-for="v in voters" :key="v.id" class="flex items-center gap-1.5 text-[13px] text-[#564A23]" :class="leftOf(v) ? '' : 'font-bold'"><FaceDot :id="v.id" :name="v.name" :class="leftOf(v) ? 'opacity-40' : ''" />{{ v.name }}{{ leftOf(v) ? '還沒' : '投了' }}</span>
    </div>
    <div class="mt-2.5 flex flex-col gap-2">
      <button type="button" class="min-h-12 px-4 rounded-2xl bg-[#E6B422] text-[17px] font-black" :data-test="`strip-${say.go}`" @click="emit('go', say.go)">{{ say.button }}</button>
      <button v-if="say.also" type="button" class="min-h-12 px-4 rounded-2xl bg-white/60 font-bold" :data-test="`strip-${say.also.go}`" @click="emit('go', say.also.go)">{{ say.also.button }}</button>
    </div>
  </section>
  <!-- 自己一個人排：想問朋友時才用得到，放小一點 -->
  <button v-else-if="alone" type="button" class="w-full min-h-12 px-4 rounded-2xl border-[1.5px] border-dashed border-[#CFC6AF] font-bold text-left" data-test="strip-ask" @click="emit('go', 'ask')"><font-awesome-icon icon="fa-solid fa-heart" class="mr-2 text-[#B4533A]" />想和朋友一起決定？請大家投票</button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useVoteRound } from '../../composables/useVoteRound'
import { poolVisible } from '../../services/ideaPool'
import FaceDot from './FaceDot.vue'

export type VoteGo = 'ask' | 'deck' | 'nudge' | 'result' | 'trip'
const emit = defineEmits<{ go: [to: VoteGo] }>()
const { store, open, mineLeft, waiting, decided, state, voters, leftOf } = useVoteRound()

const names = computed(() => { const n = waiting.value.map(v => v.name); return n.length > 3 ? `${n.slice(0, 2).join('、')}等 ${n.length} 人` : n.join('、') })
const say = computed<{ title: string; text: string; go: VoteGo; button: string; also?: { go: VoteGo; button: string } } | null>(() => {
  const edit = store.canEditTrip
  switch (state.value) {
    case 'collect': return { title: `收了 ${open.value.length} 個地方`, text: '差不多了就請大家投，看先去哪幾個。', go: 'ask', button: '請大家投票', ...(mineLeft.value.length ? { also: { go: 'deck', button: '我先投' } } : {}) }
    case 'mine': return { title: '輪到你投', text: `${mineLeft.value.length} 個地方，一張一張看。`, go: 'deck', button: '開始投', ...(edit ? { also: { go: 'ask', button: '再傳一次連結' } } : {}) }
    case 'wait': return edit
      ? { title: `還差${names.value}`, text: '不想等的話，也可以先看結果。', go: 'nudge', button: waiting.value.length > 3 ? '提醒大家' : `提醒${names.value}`, also: { go: 'result', button: '先看結果' } }
      : { title: `還差${names.value}`, text: '你投好了，想改也可以。', go: 'result', button: '先看結果', also: { go: 'deck', button: '改我的票' } }
    case 'ready': return { title: '大家都投完了', text: '看看哪幾個可以直接去。', go: 'result', button: '看結果' }
    case 'done': return { title: `決定好了，去 ${decided.value.length} 個`, text: decided.value.map(d => d.name).join('、'), go: 'trip', button: '看行程' }
    default: return null
  }
})
const alone = computed(() => !poolVisible.value && store.canEditTrip && open.value.length > 1)
</script>
