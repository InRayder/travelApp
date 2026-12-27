<template>
  <TodaySheet :isOpen="isOpen" title="自訂阿琵的快速動作" data-test="quick-sheet" @close="emit('close')">
    <div class="-mt-2 flex items-center gap-2">
      <p class="flex-1 text-sm text-[#6A645A]">先點上面的位置，再點下面要放的功能</p>
      <button type="button" class="h-11 px-3.5 rounded-2xl bg-[#F3ECDA] text-sm font-bold" data-test="quick-reset" @click="saveQuick({ slots: [] })">恢復預設</button>
    </div>
    <div class="mt-2 grid grid-cols-5 gap-1 rounded-[20px] bg-[#2E2C29] text-white pt-12 pb-2.5 px-1">
      <button v-for="(id, i) in slots" :key="i" type="button" class="min-w-0 flex flex-col items-center gap-1.5 text-[13px] font-bold" :aria-pressed="slot === i"
        :style="{ transform: `translateY(-${[0, 26, 38, 26, 0][i]}px)` }" :aria-label="`第 ${i + 1} 格，${byId(id)?.label || '空的'}`" :data-test="`quick-slot-${i}`" @click="slot = i">
        <span class="w-[52px] h-[52px] rounded-full grid place-items-center text-xl text-[#2E2C29]" :class="slot === i ? 'bg-[#E6B422] outline-3 outline-offset-3 outline-[#E6B422]' : 'bg-white'"><font-awesome-icon :icon="byId(id)?.icon || 'fa-solid fa-plus'" /></span>
        <span class="max-w-full truncate">{{ byId(id)?.label || '空的' }}</span>
      </button>
    </div>

    <section v-for="g in groups" :key="g.title" class="mt-4">
      <h3 class="text-[15px] font-black">{{ g.title }}</h3>
      <div class="mt-1 grid grid-cols-4 gap-1">
        <button v-for="a in g.list" :key="a.id" type="button" class="min-w-0 min-h-[76px] flex flex-col items-center justify-center gap-1.5 text-[13px] font-bold" :aria-pressed="slots.includes(a.id)" :data-test="`quick-put-${a.id}`" @click="put(a.id)">
          <span class="w-11 h-11 rounded-[14px] grid place-items-center text-lg" :class="slots.includes(a.id) ? 'bg-[#E6B422]' : 'bg-[#F3ECDA]'"><font-awesome-icon :icon="a.icon" /></span>
          <span class="max-w-full truncate">{{ a.label }}</span>
        </button>
        <button v-if="g.title === '動作'" type="button" class="min-h-[76px] flex flex-col items-center justify-center gap-1.5 text-[13px] font-bold" data-test="quick-put-none" @click="put('')">
          <span class="w-11 h-11 rounded-[14px] grid place-items-center text-lg bg-[#F3ECDA]"><font-awesome-icon icon="fa-solid fa-xmark" /></span>空著
        </button>
      </div>
    </section>

    <h3 class="mt-5 mb-2 text-[15px] font-black">日期列怎麼顯示</h3>
    <DayLabelPick />

    <h3 class="mt-5 mb-2 text-[15px] font-black">行程裡，一站往左滑</h3>
    <div class="flex gap-2" role="radiogroup" aria-label="一站往左滑做什麼">
      <button v-for="k in SWIPE_LEFT" :key="k" type="button" role="radio" :aria-checked="quickPrefs.left === k" class="flex-1 h-11 rounded-2xl text-[15px] font-bold" :class="quickPrefs.left === k ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]'" :data-test="`quick-left-${k}`" @click="saveQuick({ left: k })">{{ QUICK_ACTIONS.find(a => a.id === k)!.label }}</button>
    </div>
    <p class="mt-3 text-[13px] text-[#6A645A]">只影響你自己。有登入的話，換手機也會跟著。</p>
    <button type="button" class="sticky bottom-0 mt-3 w-full h-[54px] rounded-[17px] bg-[#E6B422] text-lg font-black shadow-[0_0_0_8px_#FDFCF6]" data-test="quick-done" @click="emit('close')">完成</button>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { buzz } from '../../composables/usePhone'
import { menuPrefs } from '../../services/menu'
import { quickPrefs, saveQuick, slotsNow } from '../../services/quick'
import { useTripStore } from '../../stores/trip'
import { putSlot, QUICK_ACTIONS, quickChoices, SWIPE_LEFT } from '../../utils/quickPrefs'
import TodaySheet from '../today/TodaySheet.vue'
import DayLabelPick from './DayLabelPick.vue'

const props = defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ close: [] }>()
const store = useTripStore()
const ai = useAiAvailable()
const slot = ref(0)
watch(() => props.isOpen, open => { if (open) slot.value = 0 })
const slots = computed(() => slotsNow(ai.value))
const groups = computed(() => quickChoices(menuPrefs.value, { ai: ai.value, tripId: store.id }))
const byId = (id: string) => groups.value.flatMap(g => g.list).find(a => a.id === id)
const put = (id: string) => { saveQuick({ slots: putSlot(slots.value, slot.value, id) }); buzz() }
</script>
