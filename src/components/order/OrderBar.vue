<template>
  <!-- 這一天換個順序可以少繞路：先說省多少，按了才看細節 -->
  <div v-if="undo?.day === dayIndex" class="flex items-center gap-2 rounded-2xl bg-[#EEF3E6] border border-[#D3DEC3] pl-4 pr-2 py-1.5 text-sm text-[#33421F]" role="status" data-test="order-done">
    <span class="flex-1 min-w-0">順序換好了</span>
    <button type="button" class="shrink-0 h-11 px-3 font-bold" data-test="order-undo" @click="back">復原</button>
  </div>
  <div v-else-if="plan && !isHidden(dayIndex)" class="flex items-center gap-1 rounded-2xl bg-[#EEF3E6] border border-[#D3DEC3] pl-4 pr-1 py-1.5 text-sm text-[#33421F]" data-test="order-bar">
    <span class="flex-1 min-w-0">換個順序，少繞約 <b class="whitespace-nowrap">{{ kmText(plan.savedKm) }}</b></span>
    <button type="button" class="shrink-0 h-11 px-3 font-bold underline underline-offset-4" data-test="order-open" @click="orderBox.day = dayIndex">看順序</button>
    <button type="button" class="shrink-0 w-11 h-11 text-[#6B7A55]" aria-label="不用，收起來" data-test="order-hide" @click="hide(dayIndex)"><font-awesome-icon icon="fa-solid fa-times" /></button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { orderBox, useRouteOrder } from '../../composables/useRouteOrder'
import { kmText } from '../../utils/routeOrder'

const props = defineProps<{ dayIndex: number }>()
const { plans, isHidden, hide, undo, back } = useRouteOrder()
const plan = computed(() => plans.value[props.dayIndex])
</script>
