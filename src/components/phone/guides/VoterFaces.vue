<template>
  <!-- 誰想去：名字的最後一個字，最想去的多一顆星 -->
  <span v-if="voters.length" class="flex items-center -space-x-1" role="img" :aria-label="label" data-test="voter-faces">
    <FaceDot v-for="v in voters.slice(0, 4)" :id="v.id" :key="v.id" :name="v.name" :star="v.pick === 'must'" />
    <span v-if="voters.length > 4" class="pl-2 text-[13px] text-[#6A645A]">+{{ voters.length - 4 }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { PICK_NAME, tallyOf } from '../../../services/ideaPool'
import FaceDot from '../../pool/FaceDot.vue'

const props = defineProps<{ poolId: string }>()
const voters = computed(() => tallyOf(props.poolId).voters)
const label = computed(() => voters.value.map(v => `${v.name}${PICK_NAME[v.pick]}`).join('、'))
</script>
