<template>
  <TodaySheet :isOpen="isOpen" title="剩下的請 AI 補" data-test="plan-fill" @close="emit('close')">
    <section v-if="busy" role="status" class="rounded-[20px] overflow-hidden bg-[#BFE0EC] text-[#20303A]" data-test="plan-fill-busy">
      <div class="flex items-center gap-2.5 px-4 pt-3.5"><div class="flex-1"><div class="text-[17px] font-black">阿琵飛去找了</div><div class="text-sm">找好先給你看，不會直接改行程。</div></div>
        <button type="button" :class="BTN_SUB" class="!bg-white" data-test="plan-fill-stop" @click="stop">不等了</button></div>
      <FlightScene busy />
    </section>

    <template v-else-if="groups.length">
      <p class="text-sm text-[#5F5A50]">勾要的就好。你挑的站不會換天，也不會被拿掉，時間會重新接好。</p>
      <section v-for="g in groups" :key="g.day" class="mt-4" :data-test="`plan-fill-day-${g.day}`">
        <h3 class="flex items-center gap-2 text-base font-bold"><span class="w-3 h-3 rounded-full" :style="{ background: dayColor(g.day) }"></span>{{ f.date(g.day) }} 星期{{ week(g.day) }}</h3>
        <p v-if="p.plan[g.day].length" class="text-[13px] text-[#6E695F]">已排：{{ p.seq(g.day).map(f.nameOf).join('、') }}</p>
        <label v-for="x in g.items" :key="x.stop.id" class="mt-2 min-h-[60px] rounded-2xl border-2 bg-white px-3.5 py-2 flex items-center gap-3" :class="on.has(x.stop.id) ? 'border-[#E6B422] cursor-pointer' : 'border-[#EEE8D8] cursor-pointer'" :data-test="`plan-fill-item-${x.stop.id}`">
          <input type="checkbox" class="w-5 h-5 shrink-0 accent-[#E6B422]" :checked="on.has(x.stop.id)" :disabled="!on.has(x.stop.id) && !can.has(x.stop.id)" @change="toggle(x.stop.id)" />
          <span class="flex-1 min-w-0" :class="!on.has(x.stop.id) && !can.has(x.stop.id) ? 'opacity-60' : ''">
            <span class="block text-base font-bold leading-snug">{{ x.stop.name }}</span>
            <span class="block text-[13px] text-[#5F5A50]">{{ KIND[x.stop.category] }}，約 {{ spanText(x.stop.min) }}{{ x.why ? `。${x.why}` : '' }}</span>
          </span>
          <span v-if="!on.has(x.stop.id) && !can.has(x.stop.id)" class="shrink-0 text-xs font-bold text-[#8A4B00]">放不下</span>
        </label>
      </section>
      <p class="mt-3 text-[13px] text-[#6E695F]">「放不下」的，先取消同一天的別站就能換。AI 可能會寫錯，去之前先確認位置和有沒有開。</p>
      <div class="sticky -bottom-[calc(20px+env(safe-area-inset-bottom))] -mx-4 -mb-[calc(20px+env(safe-area-inset-bottom))] px-4 pt-3 pb-[calc(20px+env(safe-area-inset-bottom))] bg-[#FDFCF6] flex gap-2">
        <button type="button" :class="BTN_SUB" class="!h-[52px] shrink-0 whitespace-nowrap" data-test="plan-fill-none" @click="d.fill = null">都不要</button>
        <button type="button" :class="BTN_MAIN" :disabled="!on.size" data-test="plan-fill-apply" @click="apply">加進行程（{{ on.size }}）</button>
      </div>
    </template>

    <template v-else-if="free.length">
      <p class="text-[15px] leading-relaxed text-[#55504A]">AI 會照每天剩下的時間，找你挑的地方附近還能去哪。找好先給你看，勾了才會放進去。</p>
      <ul class="my-3 rounded-2xl bg-white border border-[#EEE8D8] divide-y divide-[#F0EBDD]">
        <li v-for="x in free" :key="x.day" class="px-3.5 py-2.5 flex items-center gap-2.5">
          <span class="w-3 h-3 rounded-full shrink-0" :style="{ background: dayColor(x.day) }"></span>
          <span class="flex-1 min-w-0"><span class="block font-bold">{{ f.date(x.day) }} 星期{{ week(x.day) }}</span><span class="block text-[13px] text-[#6E695F] truncate">{{ p.seq(x.day).map(f.nameOf).join('、') || '還空著' }}</span></span>
          <span class="shrink-0 text-sm text-[#5F5A50]">還有約 {{ spanText(x.free) }}</span>
        </li>
      </ul>
      <label class="block mb-3"><span class="block text-sm font-bold mb-1.5">想補什麼樣的？（可以不填）</span>
        <input v-model="wish" :class="INPUT" maxlength="100" placeholder="例如：多逛街、下雨也能去、帶小孩" data-test="plan-fill-wish" /></label>
      <button type="button" :class="BTN_MAIN" data-test="plan-fill-ask" @click="ask"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" />幫我補，用 1 次 AI</button>
    </template>
    <p v-else class="text-[15px] text-[#55504A]" data-test="plan-fill-full">每天都差不多排滿了。想多排一點，可以把步調改成「充實」。</p>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, ref, watch } from 'vue'
import TodaySheet from '../today/TodaySheet.vue'
import { historyFor } from '../../services/experience'
import { toAiError } from '../../services/geminiClient'
import { fillPlan, fitFill, freeDays } from '../../services/planFill'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { spanText, WEEK, weekdayOf } from '../../utils/stepPlan'
import { BTN_MAIN, BTN_SUB, dayColor, INPUT, PACES, usePlanFlow } from './planFlow'

const FlightScene = defineAsyncComponent(() => import('../mascot/FlightScene.vue'))
defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ close: [] }>()
const KIND = { fun: '景點', food: '吃', shop: '逛街' }
const f = usePlanFlow()
const { d } = f
const store = useTripStore(), notify = useNotificationStore()
const p = computed(() => f.plan.value)
const week = (i: number) => WEEK[weekdayOf(d.startDate, i)]
const free = computed(() => freeDays(p.value))

const wish = ref(''), busy = ref(false)
let ctl: AbortController | null = null
const stop = () => { ctl?.abort(); ctl = null; busy.value = false }
onBeforeUnmount(stop)
async function ask() {
  if (busy.value) return
  const my = ctl = new AbortController()
  busy.value = true
  try {
    const out = await fillPlan({
      place: f.cityName.value, startDate: d.startDate, plan: p.value, days: free.value, home: { name: f.homeName.value, ...(f.home.value || {}) },
      wish: wish.value, pace: PACES[d.pace], history: historyFor(),
    }, { all: f.all.value, idOf: f.idOf, config: store.settings.aiSettings || null, signal: my.signal })
    if (ctl === my) d.fill = out
  } catch (e) {
    const err = toAiError(e)
    if (ctl === my && err.kind !== 'aborted') notify.add(err.message, 'error')
  } finally {
    if (ctl === my) { ctl = null; busy.value = false }
  }
}

/** 已經自己加進去的、那天刪掉的不列 */
const items = computed(() => (d.fill || []).filter(x => x.day < d.days && !d.picks[x.stop.id]))
const groups = computed(() => p.value.D.map(day => ({ day, items: items.value.filter(x => x.day === day) })).filter(g => g.items.length))
const want = ref<string[]>([])
watch(() => d.fill, () => { want.value = [...fitFill(f.all.value, f.input.value, items.value)] }, { immediate: true })
/** 勾了而且放得下的；行程中途改過就重新算 */
const on = computed(() => fitFill(f.all.value, f.input.value, items.value.filter(x => want.value.includes(x.stop.id))))
/** 還可以再勾的 */
const can = computed(() => {
  const now = items.value.filter(x => on.value.has(x.stop.id))
  return new Set(items.value.filter(x => !on.value.has(x.stop.id) && fitFill(f.all.value, f.input.value, [...now, x]).has(x.stop.id)).map(x => x.stop.id))
})
const toggle = (id: string) => { want.value = on.value.has(id) ? [...on.value].filter(x => x !== id) : [...on.value, id] }
const apply = () => {
  f.addFill(items.value.filter(x => on.value.has(x.stop.id)))
  emit('close')
}
</script>
