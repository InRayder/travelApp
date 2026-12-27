<template>
  <!-- 排哪一天：每天都列，標出離得最近的那天。照直線距離算，不用 AI -->
  <TodaySheet :isOpen="!!item" :title="item ? `「${item.key}」排哪一天？` : ''" data-test="put-sheet" @close="emit('close')">
    <template v-if="item">
      <p class="-mt-2 mb-3 text-sm text-[#55504A]">{{ best ? '照直線距離比的，實際車程可能不同' : item.point ? '行程裡還沒有地點可以比遠近' : '還不知道這裡的位置，比不出哪天順路' }}</p>
      <button v-if="!item.point && center && store.canEditTrip" type="button" class="w-full min-h-12 mb-2 px-4 rounded-2xl border-[1.5px] border-dashed border-[#CFC6AF] font-bold text-left" :disabled="finding" data-test="put-locate" @click="locate([item.key])">
        <font-awesome-icon :icon="finding ? 'fa-solid fa-spinner' : 'fa-solid fa-location-crosshairs'" :spin="finding" class="mr-2" />{{ finding ? '正在找位置…' : '找位置，看哪天順路' }}
      </button>
      <button v-for="n in list" :key="n.day" type="button" class="day" :class="tagOf(n) ? 'is-best' : ''" :data-test="`put-${n.day}`" @click="choose(n.day)">
        <span class="flex-1 min-w-0">
          <b class="block text-[17px] tabular-nums">{{ dateText(store.days[n.day].dateStr) }}<span v-if="areas[n.day]" class="font-normal text-[15px]"> {{ areas[n.day] }}</span></b>
          <span class="block text-sm text-[#55504A] truncate">{{ line(n) }}</span>
        </span>
        <span v-if="tagOf(n)" class="shrink-0 px-2.5 py-1 rounded-full bg-[#2E2C29] text-white text-[13px] font-bold">{{ tagOf(n) }}</span>
      </button>
      <label class="mt-3 flex items-center gap-3 text-[15px]"><span class="flex-1">幾點到<span class="block text-[13px] text-[#6A645A]">不填就接在那天最近的一站後面</span></span>
        <input v-model="time" type="time" class="h-12 w-36 px-3 rounded-xl border-[1.5px] border-[#EAE3D0] bg-white text-base tabular-nums" data-test="put-time" /></label>
      <template v-if="ai">
        <button v-if="!advice" type="button" class="mt-3 w-full min-h-12 rounded-2xl bg-[#F3ECDA] font-bold disabled:opacity-60" :disabled="asking" data-test="put-ai" @click="ask"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="mr-2" />{{ asking ? 'AI 正在看行程…' : '請 AI 建議哪一天（用 1 次）' }}</button>
        <p v-else class="mt-3 px-4 py-3 rounded-2xl bg-[#F3ECDA] text-[15px]" data-test="put-advice"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="mr-1.5" /><b v-if="aiDay >= 0">{{ dateText(store.days[aiDay].dateStr) }}{{ time ? ` ${time}` : '' }}：</b>{{ advice }}</p>
        <SearchSuggestions v-if="advice" feature="guide-place" class="mt-2" />
      </template>
    </template>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useAiAvailable } from '../../../composables/useAiAvailable'
import { useGuidePlan, type GuideItem } from '../../../composables/useGuidePlan'
import { suggestItineraryPlacement } from '../../../services/aiService'
import { dateText, dayArea } from '../../../utils/dayLabel'
import { nearDays, nearest, ON_WAY_KM, type NearDay } from '../../../utils/guidePlan'
import { kmText } from '../../../utils/routeOrder'
import SearchSuggestions from '../../SearchSuggestions.vue'
import TodaySheet from '../../today/TodaySheet.vue'

const props = defineProps<{ guideKey: string }>()
const emit = defineEmits<{ close: []; done: [] }>()
const { store, itemOf, put, center, finding, locate } = useGuidePlan()
const ai = useAiAvailable()
const item = computed<GuideItem | null>(() => props.guideKey ? itemOf(props.guideKey) : null)
const list = computed(() => item.value ? nearDays(item.value.point, store.days) : [])
const best = computed(() => nearest(list.value))
const areas = computed(() => store.days.map(d => dayArea(d)))
const time = ref(''), advice = ref(''), aiDay = ref(-1), asking = ref(false)
let turn = 0
watch(() => props.guideKey, () => { turn++; time.value = advice.value = ''; aiDay.value = -1; asking.value = false })

const tagOf = (n: NearDay) => n.day === aiDay.value ? 'AI 建議' : aiDay.value < 0 && n === best.value ? n.km! < ON_WAY_KM ? '最順路' : '最近' : ''
const line = (n: NearDay) => n.event && n.km !== null ? `離「${n.event.title}」${kmText(n.km)}` : store.days[n.day].events.length ? `${store.days[n.day].events.length} 站` : '這天還空著'

async function ask() {
  const g = item.value, mine = ++turn, s = store.settings.aiSettings
  if (!g) return
  asking.value = true
  const r = await suggestItineraryPlacement(s?.apiKey || '', s?.model || '', { ...g.guide, title: g.key }, store.days, s?.enableGoogleSearch)
  if (mine !== turn) return
  asking.value = false
  advice.value = r.reason || '看不出來，自己選一天'
  aiDay.value = r.dayIndex
  if (r.dayIndex >= 0 && /^\d{1,2}:\d{2}$/.test(r.suggestedTime || '')) time.value = r.suggestedTime!.padStart(5, '0')
}
function choose(day: number) {
  if (put(props.guideKey, day, time.value)) emit('done')
  emit('close')
}
</script>

<style scoped>
.day { width: 100%; min-height: 62px; margin-bottom: 8px; padding: 8px 14px; display: flex; align-items: center; gap: 10px; text-align: left; border-radius: 18px; background: #F3ECDA; }
.day.is-best { background: #FBE7A8; }
</style>
