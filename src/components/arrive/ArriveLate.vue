<template>
  <!-- 今天到了新城市、還沒拍：當天都可以補 -->
  <section v-if="late" class="min-h-14 pl-4 pr-1 py-1.5 rounded-[18px] bg-[#2E2C29] text-[#FFFBEF] flex items-center gap-2" data-test="arrive-late">
    <span class="flex-1 min-w-0 text-[15px] leading-snug">還沒拍{{ late.town.label }}，今天都可以補</span>
    <button type="button" class="h-11 px-4 shrink-0 rounded-[13px] bg-[#E6B422] text-[#2E2C29] font-black" data-test="arrive-late-snap" @click="askLate(hm(now))">拍一下</button>
    <button type="button" class="w-11 h-11 shrink-0" aria-label="不拍了" data-test="arrive-late-drop" @click="dropLate"><font-awesome-icon icon="fa-solid fa-times" /></button>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { arrive, askLate, dropLate } from '../../services/arrive'
import { useTripStore } from '../../stores/trip'
import { hm, recorded, type ActualStops } from '../../utils/actual'
import { localIsoDate } from '../../utils/today'

const props = defineProps<{ now: Date; stops: ActualStops }>()
const store = useTripStore()
const late = computed(() => {
  const l = arrive.late
  // 按了復原就不算到過
  return l && !arrive.ask && l.tripId === store.id && l.date === localIsoDate(props.now) && (!l.eventId || recorded(props.stops[l.eventId])) ? l : null
})
</script>
