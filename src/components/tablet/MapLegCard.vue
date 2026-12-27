<template>
  <section class="rounded-[18px] bg-white shadow-[0_8px_26px_rgba(0,0,0,0.2)] text-[#2E2C29] pl-3.5 pr-1.5 py-1.5" aria-label="交通資訊" data-test="map-leg-card">
    <!-- 點站列出前後兩段，點線列出那段的每一步。這句放裡面：根元素前面有註解的話，外面量不到高度 -->
    <template v-if="leg">
      <div class="flex items-center gap-2 min-h-11">
        <span class="flex-1 min-w-0 flex items-center gap-1.5 text-[15px] font-black"><i class="dot" :style="pin(leg.from)">{{ leg.from + 1 }}</i><span class="truncate">{{ events[leg.from].title }}</span><font-awesome-icon icon="fa-solid fa-arrow-right" class="shrink-0 text-xs text-[#6A645A]" /><i class="dot" :style="pin(leg.to)">{{ leg.to + 1 }}</i><span class="truncate">{{ events[leg.to].title }}</span></span>
        <button type="button" class="w-11 h-11 shrink-0 text-[#6A645A]" aria-label="關閉" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-xmark" /></button>
      </div>
      <LegLines v-if="steps(leg.to).length" class="mb-1.5 mr-2" :legs="steps(leg.to)" :currency="events[leg.to].currency" passes />
      <p v-else-if="!notes?.[leg.to]" class="pb-2.5 text-sm text-[#6A645A]">還沒設定怎麼去</p>
      <p v-if="notes?.[leg.to]" class="pb-2.5 pr-2 text-[13px] text-[#6A645A]" data-test="leg-note">{{ notes[leg.to] }}</p>
    </template>
    <div v-else class="flex items-start">
      <div class="flex-1 min-w-0">
        <button v-for="r in rows" :key="r.to" type="button" class="w-full min-h-11 flex items-center gap-2 text-left text-[14.5px]" @click="emit('leg', r.to)">
          <span class="shrink-0 text-[13px] text-[#6A645A]">{{ r.label }}</span>
          <i class="dot" :style="pin(r.other)">{{ r.other + 1 }}</i>
          <font-awesome-icon :icon="r.icon" class="shrink-0 w-4 text-sm text-[#6A645A]" />
          <b class="min-w-0 truncate">{{ r.text }}</b>
          <span class="ml-auto shrink-0 text-[13px] text-[#6A645A] tabular-nums">{{ r.when }}</span>
          <font-awesome-icon icon="fa-solid fa-chevron-right" class="shrink-0 text-[11px] text-[#6A645A]" />
        </button>
      </div>
      <button type="button" class="w-11 h-11 shrink-0 text-[#6A645A]" aria-label="關閉" @click="emit('close')"><font-awesome-icon icon="fa-solid fa-xmark" /></button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Event } from '../../stores/types'
import { displayPrefs } from '../../services/displayPrefs'
import { formatTime } from '../../utils/time'
import { getTransportIcon, legArrival, legMinutes, legTitle, minutesText } from '../../utils/transportDisplay'
import LegLines from '../phone/LegLines.vue'
import { categoryStyle } from './categoryStyle'

const props = defineProps<{ events: Event[]; focus: { stop: number } | { leg: number }; /** 地圖查到的補充，照抵達那站的順序 */ notes?: Record<number, string> }>()
const emit = defineEmits<{ leg: [to: number]; close: [] }>()

const time = (t: string) => formatTime(t, displayPrefs.timeFormat)
const steps = (i: number) => props.events[i]?.transports || []
const pin = (i: number) => ({ background: categoryStyle(props.events[i]?.category).pin })
const leg = computed(() => 'leg' in props.focus && props.events[props.focus.leg - 1] ? { from: props.focus.leg - 1, to: props.focus.leg } : null)

const rows = computed(() => {
  if (!('stop' in props.focus)) return []
  const i = props.focus.stop
  return [{ label: '從', to: i, other: i - 1 }, { label: '往', to: i + 1, other: i + 1 }].filter(r => r.to > 0 && props.events[r.to]).map(r => {
    const list = steps(r.to), main = list.find(t => t.type !== 'walk') || list[0]
    const min = list.reduce((n, t) => n + (legMinutes(t) || 0), 0), first = list.find(t => t.dep), last = [...list].reverse().find(t => legArrival(t))
    return {
      ...r,
      icon: main ? getTransportIcon(main.type) : 'fa-solid fa-plus',
      text: main ? [`${legTitle(main)}${list.length > 1 ? ` 等 ${list.length} 段` : ''}`, min && minutesText(min)].filter(Boolean).join('・') : '還沒設定怎麼去',
      when: first?.dep ? `${time(first.dep)}${last ? `→${time(legArrival(last)!)}` : ''}` : '',
    }
  })
})
</script>

<style scoped>
.dot { flex: none; width: 22px; height: 22px; border-radius: 50%; color: #fff; font: 700 12px/22px 'Noto Sans TC', sans-serif; text-align: center; }
</style>
