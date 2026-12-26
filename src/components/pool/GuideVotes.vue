<template>
  <!-- 想去池：想去（愛心）／一定要；compact 用在列表卡片上 -->
  <div class="flex flex-col gap-1.5" data-tour="votes" data-test="guide-votes">
    <div class="flex gap-2">
      <button type="button" class="flex items-center gap-1.5 rounded-full font-bold border transition-colors"
        :class="[compact ? 'h-8 px-2.5 text-xs' : 'h-10 px-3.5 text-sm', tally.mine === 'love' ? 'bg-[#FDE2E4] border-[#F4A9B0] text-[#C0394B]' : 'bg-white border-[#E5DFCE] text-[#55504A]']"
        :aria-pressed="tally.mine === 'love'" data-test="vote-love" @click.stop="toggle('love')">
        <font-awesome-icon :icon="tally.mine === 'love' ? 'fa-solid fa-heart' : 'fa-regular fa-heart'" />想去<span v-if="tally.love" class="tabular-nums">{{ tally.love }}</span>
      </button>
      <button type="button" class="flex items-center gap-1.5 rounded-full font-bold border transition-colors"
        :class="[compact ? 'h-8 px-2.5 text-xs' : 'h-10 px-3.5 text-sm', tally.mine === 'must' ? 'bg-[#FFF1C2] border-[#E6B422] text-[#7A5B00]' : 'bg-white border-[#E5DFCE] text-[#55504A]']"
        :aria-pressed="tally.mine === 'must'" data-test="vote-must" @click.stop="toggle('must')">
        <font-awesome-icon icon="fa-solid fa-star" :class="tally.mine === 'must' ? 'text-[#E6B422]' : 'text-[#C9BF9F]'" />一定要<span v-if="tally.must" class="tabular-nums">{{ tally.must }}</span>
      </button>
      <span v-if="compact && tally.comments" class="h-8 px-1 flex items-center gap-1 text-xs text-[#8A8478]"><font-awesome-icon icon="fa-regular fa-comment" />{{ tally.comments }}</span>
    </div>
    <p v-if="!compact && tally.voters.length" class="text-xs text-[#8A8478]" data-test="voters">
      <template v-for="(v, i) in tally.voters" :key="v.id">{{ i ? '、' : '' }}{{ v.name }}<font-awesome-icon v-if="v.pick === 'must'" icon="fa-solid fa-star" class="text-[#E6B422] text-[10px] ml-0.5" /></template>
      {{ tally.voters.length > 1 ? '都' : '' }}想去
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { setPick, tallyOf, type Pick } from '../../services/ideaPool'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'

const props = defineProps<{ poolId: string; compact?: boolean }>()
const tally = computed(() => tallyOf(props.poolId))
const notify = useNotificationStore()
const store = useTripStore()

const toggle = async (p: Pick) => {
  if (!store.guardArchived()) return
  try {
    await setPick(props.poolId, tally.value.mine === p ? null : p)
  } catch (e: any) {
    console.error(e)
    notify.add(String(e?.code || '').includes('permission') ? '投票被拒絕：請確認 firestore.rules 已更新' : '投票沒有存到，請稍後再試', 'error')
  }
}
</script>
