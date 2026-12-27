<template>
  <!-- 日期列，在拇指按得到的地方。7 天以內按住左右滑，一天一天看；更多天改成捲動，多一個「全部」 -->
  <div class="fixed inset-x-0 px-3 strip flex gap-1.5" :class="phone.fan ? 'invisible' : ''" data-tour="days" data-test="day-strip">
    <div ref="bar" class="relative flex-1 min-w-0 h-12 flex rounded-[17px] bg-white border-[1.5px] border-[#EAE3D0] shadow-[0_4px_16px_rgba(60,45,0,.12)]"
      :class="long ? 'overflow-x-auto no-scrollbar touch-pan-x overscroll-x-contain' : 'touch-none'" role="group" aria-label="選哪一天"
      @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
      <button v-for="(d, i) in days" :key="i" type="button" class="day" :class="i === current ? 'is-on' : ''" :style="long ? { flex: `0 0 ${label === 'date' ? 18.6 : 22.6}%` } : undefined"
        :aria-pressed="i === current" :aria-label="`第 ${i + 1} 天，${d.dateStr}`" :data-test="`day-${i}`" @click="onClick($event, i)">
        <b class="text-[15px] tabular-nums">{{ dayText(d.dateStr, i, label)[0] }}</b>
        <span class="max-w-full truncate tabular-nums">{{ dayText(d.dateStr, i, label)[1] }}<template v-if="days.length <= 3 && areas[i]">・{{ areas[i] }}</template></span>
      </button>
    </div>
    <button v-if="long" type="button" class="shrink-0 w-[50px] h-12 rounded-[17px] bg-white border-[1.5px] border-[#EAE3D0] shadow-[0_4px_16px_rgba(60,45,0,.12)] flex flex-col items-center justify-center gap-0.5 text-xs" aria-label="看全部的日期" data-test="day-all" @click="allOpen = true">
      <font-awesome-icon icon="fa-solid fa-calendar-days" class="text-[15px]" />全部
    </button>
    <div v-if="bubble" class="absolute bottom-[calc(100%+8px)] px-4 py-2 rounded-2xl bg-[#2E2C29] text-white text-sm text-center whitespace-nowrap pointer-events-none" :style="{ left: bubbleX + '%', transform: `translateX(-${bubbleX}%)` }">
      <b class="block text-lg">Day {{ current + 1 }}<template v-if="areas[current]">・{{ areas[current] }}</template></b>{{ dateText(days[current]?.dateStr || '') }}・{{ days[current]?.events.length || 0 }} 站
    </div>
  </div>

  <TodaySheet :isOpen="allOpen" :title="`全部 ${days.length} 天`" data-test="day-all-sheet" @close="allOpen = false">
    <div class="grid grid-cols-2 gap-2">
      <button v-for="(d, i) in days" :key="i" type="button" class="min-w-0 min-h-[58px] px-3.5 py-2 rounded-2xl text-left" :class="i === current ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]'" @click="allOpen = false; emit('select', i)">
        <b class="block text-[17px] tabular-nums">{{ dateText(d.dateStr) }}</b>
        <span class="block text-[13px] truncate">Day {{ i + 1 }}{{ areas[i] ? `・${areas[i]}` : '' }}{{ i === today ? '・今天' : '' }}</span>
      </button>
    </div>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { buzz, phone } from '../../composables/usePhone'
import type { Day } from '../../stores/types'
import { dateText, dayArea, dayText } from '../../utils/dayLabel'
import type { DayLabel } from '../../utils/quickPrefs'
import TodaySheet from '../today/TodaySheet.vue'

const props = defineProps<{ days: Day[]; current: number; label: DayLabel; today: number }>()
const emit = defineEmits<{ select: [i: number] }>()
const long = computed(() => props.days.length > 7)
const areas = computed(() => props.days.map(dayArea))
const allOpen = ref(false)
const bar = ref<HTMLElement | null>(null)

// 按住滑：7 天以內
const bubble = ref(false)
const bubbleX = computed(() => (props.current + .5) / props.days.length * 100)
let sliding = false
let hide: ReturnType<typeof setTimeout> | undefined
const pick = (x: number) => {
  const r = bar.value!.getBoundingClientRect()
  const i = Math.max(0, Math.min(props.days.length - 1, Math.floor((x - r.left) / r.width * props.days.length)))
  if (i !== props.current) { emit('select', i); buzz(8) }
}
const down = (e: PointerEvent) => {
  if (long.value || e.button) return
  sliding = true
  clearTimeout(hide)
  bar.value!.setPointerCapture?.(e.pointerId)
  pick(e.clientX)
  bubble.value = true
}
const move = (e: PointerEvent) => { if (sliding) pick(e.clientX) }
const up = () => {
  if (!sliding) return
  sliding = false
  hide = setTimeout(() => { bubble.value = false }, 500)
}
/** 捲動的長日期列，或鍵盤按的；短的在 pointerdown 就換了 */
const onClick = (e: MouseEvent, i: number) => { if (long.value || !e.detail) emit('select', i) }

const center = async (behavior: ScrollBehavior) => {
  await nextTick()
  const el = bar.value, cur = el?.children[props.current] as HTMLElement | undefined
  if (long.value && el && cur) el.scrollTo?.({ left: cur.offsetLeft - (el.clientWidth - cur.offsetWidth) / 2, behavior })
}
onMounted(() => center('auto'))
watch(() => [props.current, props.days.length], () => center('smooth'))
</script>

<style scoped>
.strip { bottom: calc(max(10px, env(safe-area-inset-bottom)) + 80px); z-index: 45; }
.day { flex: 1 1 0; min-width: 0; margin: 3px 0; padding: 0 3px; border-radius: 13px; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 12px; line-height: 1.2; color: #6A645A; touch-action: inherit; transition: background .15s; }
.day b { color: #2E2C29; }
.day.is-on, .day.is-on b { background: #2E2C29; color: #fff; }
.day:first-child { margin-left: 3px; }
.day:last-child { margin-right: 3px; }
</style>
