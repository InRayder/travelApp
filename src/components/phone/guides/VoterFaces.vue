<template>
  <!-- 誰想去：名字的第一個字，一定要的多一顆星 -->
  <span v-if="voters.length" class="flex items-center -space-x-1" role="img" :aria-label="label" data-test="voter-faces">
    <span v-for="v in voters.slice(0, 4)" :key="v.id" class="relative w-[22px] h-[22px] rounded-full grid place-items-center text-[11px] font-bold text-white border-[1.5px] border-[#FDFCF6]" :style="{ background: tone(v.id) }">
      {{ [...v.name].slice(-1)[0] }}<font-awesome-icon v-if="v.pick === 'must'" icon="fa-solid fa-star" class="absolute -top-1 -right-1 text-[10px] text-[#E6B422] star" />
    </span>
    <span v-if="voters.length > 4" class="pl-2 text-[13px] text-[#6A645A]">+{{ voters.length - 4 }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ideaPool, tallyOf } from '../../../services/ideaPool'

const props = defineProps<{ poolId: string }>()
const voters = computed(() => tallyOf(props.poolId).voters)
const label = computed(() => voters.value.map(v => `${v.name}${v.pick === 'must' ? '一定要去' : '想去'}`).join('、'))
const TONES = ['#23567F', '#A3471F', '#7A3E78', '#2F6B33', '#8A5A00', '#4A4E8C']
/** 照投過票的人排順序，同一趟裡不會兩個人同色 */
const everyone = computed(() => Object.keys(ideaPool.votes).sort())
const tone = (id: string) => TONES[Math.max(0, everyone.value.indexOf(id)) % TONES.length]
</script>

<style scoped>
.star { stroke: #FDFCF6; stroke-width: 60px; paint-order: stroke; }
</style>
