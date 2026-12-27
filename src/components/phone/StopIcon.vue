<template>
  <!-- 一站左邊的小圖示：有地點類型就放類型的圖（鳥居、博物館…），沒有就放類別的 -->
  <span class="w-8 h-8 shrink-0 rounded-[11px] grid place-items-center text-sm" :style="{ background: done ? '#E4DECF' : catTint(event.category) }" :data-kind="!done && kind ? kind : undefined" data-test="stop-icon">
    <font-awesome-icon v-if="done" icon="fa-solid fa-check" />
    <KindIcon v-else-if="kind" :kind="kind" class="w-7 h-7" />
    <font-awesome-icon v-else :icon="icon" />
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Event } from '../../stores/types'
import { kindOf } from '../../utils/placeKind'
import KindIcon from '../kind/KindIcon.vue'
import { useTabletItinerary } from '../tablet/useTabletItinerary'
import { catTint } from './tint'

const props = defineProps<{ event: Event; done?: boolean }>()
const { categoryIcon } = useTabletItinerary()
const kind = computed(() => kindOf(props.event))
/** 景點類別的圖示是鳥居，看不出類型的景點放鳥居會誤會，改用一般的地點 */
const icon = computed(() => { const i = categoryIcon(props.event.category); return i.includes('torii-gate') ? 'fa-solid fa-location-dot' : i })
</script>
