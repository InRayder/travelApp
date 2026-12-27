<template>
  <!-- 交通的每一段：往哪、幾點到幾點、幾號月台、幾分鐘 -->
  <ul class="border-l-[3px] border-[#D3E4F3] pl-3 py-0.5" data-test="leg-lines">
    <li v-for="(t, i) in legs" :key="i" class="flex items-center gap-2.5 min-h-[46px] py-1">
      <font-awesome-icon :icon="getTransportIcon(t.type)" class="shrink-0 w-4 text-sm text-[#6A645A]" />
      <div class="flex-1 min-w-0">
        <div class="text-[14.5px] font-bold break-words">{{ legTitle(t) }}<span v-if="t.direction" class="ml-1.5 font-normal text-[13px] text-[#6A645A]">往 {{ t.direction }}</span></div>
        <div class="text-[13px] text-[#6A645A] tabular-nums">
          <b v-if="t.dep" class="text-[#2E2C29]">{{ time(t.dep) }}<template v-if="legArrival(t)">→{{ time(legArrival(t)) }}</template></b>{{ detail(t) }}
        </div>
        <div v-if="full && t.note" class="text-[13px] text-[#6A645A]">{{ t.note }}</div>
        <div v-if="full && t.schedules?.length" class="mt-1 text-[13px] text-[#6A645A] tabular-nums" data-test="leg-schedules">
          前後班次：<span v-for="(s, n) in t.schedules" :key="n">{{ n ? '、' : '' }}{{ time(s.dep) }}<template v-if="s.arr">→{{ time(s.arr) }}</template><template v-if="s.note">（{{ s.note }}）</template></span>
        </div>
        <a v-if="full && t.type !== 'walk'" :href="scheduleSearchUrl(t)" target="_blank" rel="noopener" class="min-h-11 inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[#8A6A00]" data-test="leg-search">{{ t.type === 'taxi' || t.type === 'drive' ? '查預約' : t.type === 'flight' ? '查航班動態' : '查班次' }}<font-awesome-icon icon="fa-solid fa-arrow-up-right-from-square" class="text-[11px]" /></a>
      </div>
      <PassButton v-if="passes && passOf(t)" :pass="passOf(t)!" short />
    </li>
  </ul>
</template>

<script setup lang="ts">
import { useTripStore } from '../../stores/trip'
import type { Transport } from '../../stores/types'
import { displayPrefs } from '../../services/displayPrefs'
import { formatTime } from '../../utils/time'
import { fareText, getTransportIcon, legArrival, legMinutes, legTitle, minutesText, scheduleSearchUrl } from '../../utils/transportDisplay'
import PassButton from './PassButton.vue'

const props = defineProps<{
  legs: Transport[]
  currency?: string
  /** 每一段都放票券按鈕 */
  passes?: boolean
  /** 「怎麼去」：連備註、前後班次、查班次都列出來 */
  full?: boolean
}>()
const store = useTripStore()
const time = (t: string) => formatTime(t, displayPrefs.timeFormat)
const passOf = (t: Transport) => store.passes.find(p => p.id === t.passId)
const detail = (t: Transport) => {
  const parts = [
    t.depAirport && t.arrAirport && `${t.depAirport}→${t.arrAirport}`,
    t.platform && `${t.platform} 號月台`,
    legMinutes(t) && minutesText(legMinutes(t)),
    t.distanceKm && `${t.distanceKm} 公里`,
    t.car,
    t.cost && fareText(t.cost, props.currency, store),
  ].filter(Boolean).join('・')
  return parts ? (t.dep ? '・' : '') + parts : ''
}
</script>
