<template>
  <!-- 按過「到了」：看差多少、改時間、復原 -->
  <TodaySheet :isOpen="isOpen && !!event" :title="event ? `到${event.title}了` : ''" data-test="sheet-arrived" @close="emit('close')">
    <template v-if="event && rec">
      <p class="text-[15px]"><b class="tabular-nums">{{ rec.a }}</b> 到<template v-if="late !== null">，{{ late ? `比計畫${lateText(late)}` : '跟計畫一樣準' }}</template></p>
      <label class="mt-3 flex items-center gap-3 text-sm text-[#55504A]">早就到了？改時間
        <input type="time" :value="rec.a" class="h-11 px-3 rounded-xl border border-[#D8CFBA] bg-white text-base text-[#33312D]" data-test="arrived-time" @change="changeTime" />
      </label>
      <p v-if="gains" class="mt-3 rounded-2xl bg-[#E3EEE1] px-3.5 py-3 text-sm text-[#1F3A2E]" data-test="arrived-gains">手札多了可以貼的：{{ gains }}</p>
      <button v-if="today" type="button" class="mt-3 w-full h-12 rounded-2xl border border-[#D8CFBA] font-bold" data-test="arrived-snap" @click="snap"><font-awesome-icon icon="fa-solid fa-mountain-sun" class="mr-2" />拍一下，記住這一站</button>
      <p v-if="demo" class="mt-3 text-[13px] text-[#6E695F]">現在是預覽，這筆不會存起來。</p>
      <div class="mt-4 flex gap-2">
        <button type="button" class="h-12 px-4 rounded-2xl bg-[#F3ECDA] font-bold" data-test="arrived-undo" @click="emit('undo')">按錯了，復原</button>
        <button type="button" class="flex-1 h-12 rounded-2xl bg-[#E6B422] font-black" data-test="arrived-ok" @click="emit('close')">好</button>
      </div>
    </template>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Event } from '../../stores/types'
import { isHm, lateText, minutesLate, type ActualStop } from '../../utils/actual'
import { askStop } from '../../services/arrive'
import { localIsoDate } from '../../utils/today'
import TodaySheet from './TodaySheet.vue'

const props = defineProps<{ isOpen: boolean; event: Event | null; rec: ActualStop | null; demo: boolean }>()
const emit = defineEmits<{ close: []; time: [hm: string]; undo: [] }>()
const late = computed(() => (props.rec?.a && props.rec.p ? minutesLate(props.rec.p, props.rec.a) : null))
/** 補記以前的日子就不用拍了；預覽哪一天都能試 */
const today = computed(() => props.demo || props.rec?.d === localIsoDate(new Date()))
function snap() {
  const { event: e, rec: r, demo } = props
  emit('close')
  if (e && r) void askStop(e, r.d, r.a || '', demo)
}
const changeTime = (ev: globalThis.Event) => { const v = (ev.target as HTMLInputElement).value; if (isHm(v)) emit('time', v) }
/** 這一站在手札多出哪些東西（跟 utils/journal 的 materialsOf 一致） */
const gains = computed(() => {
  const e = props.event
  if (!e) return ''
  const stop = e.category !== 'flight' && e.category !== 'transport'
  return [stop && '地名', stop && '到站時間', e.transports?.some(t => ['flight', 'public', 'express', 'ferry'].includes(t.type)) && '車票', stop && e.lat != null && '走過的路線'].filter(Boolean).join('、')
})
</script>
