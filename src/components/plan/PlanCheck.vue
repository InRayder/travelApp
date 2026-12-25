<template>
  <div class="grid gap-3.5 md:gap-5" :class="wide && !portrait ? 'grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-start' : ''">
    <div class="flex flex-col gap-3.5">
      <section class="rounded-[22px] p-[18px]" :class="ok ? 'bg-[#EAF1E1] text-[#3F4F2A]' : 'bg-[#FAF0D2] text-[#5C4500]'" data-test="plan-summary">
        <div class="flex items-center gap-2">
          <div class="flex-1 min-w-0"><div class="text-[22px] font-black">{{ ok ? '可以出發了' : '還有地方要看' }}</div><div class="text-sm">{{ ok ? (total >= 95 ? '細節也補好了' : `完成 ${total}%，剩下的都不影響出門`) : '點下面紅色的那項就會帶你過去' }}</div></div>
          <svg ref="el" aria-hidden="true" viewBox="-14 8 262 200" class="ap-scene shrink-0 overflow-visible w-[104px] md:w-[140px]" :class="{ 'ap-rest': !awake }" v-html="ok ? AP_CHEER : AP_LOST"></svg>
        </div>
        <div role="progressbar" aria-label="完成度" :aria-valuenow="total" aria-valuemax="100" class="mt-3 h-2.5 rounded-full bg-white overflow-hidden"><div class="h-full bg-[#5F7548] transition-[width] duration-500" :style="{ width: `${total}%` }"></div></div>
      </section>
      <section :class="CARD" class="px-4 py-1">
        <component :is="c.go ? 'button' : 'div'" v-for="(c, i) in checks" :key="c.id" :type="c.go ? 'button' : undefined" class="w-full min-h-[62px] py-2 flex items-center gap-2.5 text-left" :class="i ? 'border-t border-[#F0EADB]' : ''" :data-test="`plan-check-${c.id}`" @click="c.go?.()">
          <span class="flex-1"><span class="block text-base font-bold">{{ c.name }}</span><span class="block text-[13px] text-[#5F5A50]">{{ c.note }}</span></span>
          <span class="shrink-0 text-[13px] font-bold px-2.5 py-1.5 rounded-[10px]" :class="c.done ? 'bg-[#EAF1E1] text-[#3F4F2A]' : c.must ? 'bg-[#FBE8E8] text-[#8F2B30]' : 'bg-[#F3ECDA] text-[#5F5A50]'">{{ c.done ? '好了' : c.must ? '去處理' : '可以再補' }}</span>
        </component>
      </section>
      <label v-if="auth.isSignedIn" :class="CARD" class="p-4 flex items-center gap-3 cursor-pointer">
        <input v-model="sync" type="checkbox" class="w-5 h-5 accent-[#E6B422]" data-test="plan-sync" />
        <span><span class="block font-bold">同步到雲端</span><span class="block text-[13px] text-[#5F5A50]">{{ sync ? '登入同一帳號的其他裝置也看得到' : '只存在這台裝置，之後可以在清單上傳' }}</span></span>
      </label>
    </div>

    <div v-if="aiAvailable && placed.length" class="flex flex-col gap-3.5">
      <section v-if="busy" role="status" class="rounded-[20px] overflow-hidden bg-[#BFE0EC] text-[#20303A]" data-test="plan-ai-busy">
        <div class="flex items-center gap-2.5 px-4 pt-3.5"><div class="flex-1"><div class="text-[17px] font-black">阿琵飛去查了</div><div class="text-sm">查好先給你看，不會直接改行程。</div></div>
          <button type="button" :class="BTN_SUB" class="!bg-white" data-test="plan-ai-stop" @click="stop">不等了</button></div>
        <FlightScene busy />
      </section>
      <section v-else-if="d.ai" :class="CARD" class="p-4" data-test="plan-ai-review">
        <h2 class="text-[17px] font-bold">看過再決定要不要</h2>
        <p class="text-sm text-[#5F5A50]">AI 可能會寫錯，店去之前先確認還有沒有開。</p>
        <div v-for="g in d.ai.food" :key="g.id" class="border-t border-[#F0EADB] py-3 mt-3" role="radiogroup" :aria-label="mealText(g.id)">
          <h3 class="text-sm font-bold mb-1.5">{{ mealText(g.id) }}</h3>
          <div class="flex flex-col gap-1.5">
            <button v-for="(o, k) in g.options" :key="k" type="button" role="radio" :aria-checked="food[g.id] === k" class="w-full min-h-[52px] rounded-[14px] border-2 px-3 py-1.5 flex items-center gap-2.5 text-left" :class="food[g.id] === k ? 'border-[#E6B422] bg-[#FFFBEE]' : 'border-[#EEE8D8]'" @click="food[g.id] = food[g.id] === k ? -1 : k">
              <span class="flex-1 min-w-0"><span class="block text-[15px] font-bold leading-snug">{{ o.name }}</span><span class="block text-[13px] text-[#5F5A50]">{{ o.why }}</span></span>
              <font-awesome-icon v-if="food[g.id] === k" icon="fa-solid fa-check" class="text-[#8A6A06]" />
            </button>
          </div>
        </div>
        <label v-for="x in lines" :key="x.key" class="border-t border-[#F0EADB] py-3 flex items-start gap-3 cursor-pointer">
          <input v-model="take[x.key]" type="checkbox" class="mt-1 w-5 h-5 shrink-0 accent-[#E6B422]" />
          <span><span class="block text-[13px] text-[#6E695F]">{{ x.at }}</span><span class="block text-[15px] font-semibold leading-snug">{{ x.text }}</span></span>
        </label>
        <div class="flex gap-2 pt-2"><button type="button" :class="BTN_SUB" class="!h-[52px] shrink-0 whitespace-nowrap" @click="d.ai = null">都不要</button>
          <button type="button" :class="BTN_MAIN" :disabled="!count" data-test="plan-ai-apply" @click="apply">加進行程（{{ count }}）</button></div>
      </section>
      <section v-else class="rounded-[20px] bg-[#F3ECDA] p-4 flex flex-col gap-2.5" data-test="plan-ai">
        <div><h2 class="text-[17px] font-bold">想要的話，請 AI 補細節</h2><p class="text-sm text-[#5F5A50]">選要補哪些，不會改你的時間和順序。</p></div>
        <div role="group" aria-label="要補什麼" class="flex gap-2"><button v-for="s in POLISH_SCOPES" :key="s.id" type="button" class="flex-1" :class="chip(scopes.includes(s.id))" :aria-pressed="scopes.includes(s.id)" :data-test="`plan-scope-${s.id}`" @click="scopes = scopes.includes(s.id) ? scopes.filter(v => v !== s.id) : [...scopes, s.id]">{{ s.label }}</button></div>
        <button type="button" :class="BTN_MAIN" :disabled="!scopes.length" data-test="plan-ai-ask" @click="ask"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" />{{ scopes.length ? `補這 ${scopes.length} 種，用 1 次 AI` : '先選要補什麼' }}</button>
      </section>
    </div>
    <p v-else-if="placed.length" class="rounded-[20px] bg-[#F3ECDA] p-4 text-sm text-[#5F5A50]">餐廳、參觀重點可以之後在行程裡慢慢補。開通 AI 後，這裡可以請 AI 一次補好。</p>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, ref, watch } from 'vue'
import { AP_CHEER, AP_LOST } from '../mascot/apei'
import '../mascot/mascot.css'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { useOnScreen } from '../../composables/useOnScreen'
import { historyFor } from '../../services/experience'
import { toAiError } from '../../services/geminiClient'
import { POLISH_SCOPES, polishPlan, type PolishScope } from '../../services/planPolish'
import { useAuthStore } from '../../stores/auth'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { clock } from '../../utils/stepPlan'
import { BTN_MAIN, BTN_SUB, CARD, chip, usePlanFlow } from './planFlow'

const FlightScene = defineAsyncComponent(() => import('../mascot/FlightScene.vue'))
const sync = defineModel<boolean>('sync', { required: true })
const f = usePlanFlow()
const { d } = f
const auth = useAuthStore(), store = useTripStore(), notify = useNotificationStore()
const aiAvailable = useAiAvailable()
const wide = computed(() => !f.layout.isPhone.value)
const portrait = computed(() => f.layout.mode.value === 'tablet-portrait')
const el = ref<Element | null>(null)
const awake = useOnScreen(el)
const p = computed(() => f.plan.value)
const placed = computed(() => f.placed.value)
const ok = computed(() => f.ready.value)
const total = computed(() => f.score.value.total)

const checks = computed(() => {
  const s = Object.fromEntries(f.score.value.items.map(x => [x.id, x.got >= x.full])), empty = p.value.usable.length - p.value.filled.length
  const badDay = p.value.D.find(i => p.value.badOf(i)), loose = p.value.loose.length
  const has = (r: Record<string, unknown>) => placed.value.some(id => r[id])
  return [
    { id: 'booked', name: '機票、住宿', note: s.booked ? '都填好了' : `還沒填${[d.arr === null || d.dep === null ? '機票' : '', d.hotel.name ? '' : '住宿'].filter(Boolean).join('、')}，之後補也可以`, done: s.booked, go: () => f.go('dates') },
    { id: 'days', name: '每天的行程', note: loose ? `${loose} 站還沒選要放哪天` : empty ? `${empty} 天還空著` : `${d.days} 天，共 ${placed.value.length} 站`, done: s.days && !loose, must: true, go: () => f.go('days') },
    { id: 'time', name: '時間', note: p.value.bad ? `${p.value.bad} 站會來不及或公休` : '都接得上', done: s.time, must: true, go: () => { if (badDay !== undefined) f.day.value = badDay; void f.go('times') } },
    { id: 'travel', name: '交通', note: '先用距離估，要準再查路線', done: s.travel, go: () => f.go('times') },
    { id: 'meal', name: '吃飯', note: s.meal ? '每餐都挑好店了' : f.meals.value.some(m => d.notes.food[m.key]) ? '有幾餐的店還沒挑' : '時間留好了，店還沒挑', done: s.meal, go: () => f.go('times') },
    { id: 'tips', name: '參觀重點、提醒', note: has(d.notes.points) || has(d.notes.tips) ? '補好了' : '還沒寫，不影響出門', done: s.tips, go: undefined },
  ]
})

// ---- 請 AI 補細節：只補空欄位，先看再採用 ----
const scopes = ref<PolishScope[]>(['food', 'points', 'tips']), busy = ref(false)
const food = ref<Record<string, number>>({}), take = ref<Record<string, boolean>>({})
let ctl: AbortController | null = null
const stop = () => { ctl?.abort(); ctl = null; busy.value = false }
onBeforeUnmount(stop)
async function ask() {
  if (busy.value) return
  const my = ctl = new AbortController()
  busy.value = true
  try {
    const out = await polishPlan({
      place: f.cityName.value, scopes: [...scopes.value], history: historyFor(),
      meals: f.meals.value.map(m => ({ id: m.key, day: f.date(m.day), meal: m.meal === 'lunch' ? '午餐' : '晚餐', time: clock(m.start), near: m.near })),
      stops: p.value.filled.flatMap(i => p.value.lines[i].rows.filter(r => !r.meal).map(r => ({ id: r.id, day: f.date(i), name: r.name, time: clock(r.start) }))),
    }, { config: store.settings.aiSettings || null, signal: my.signal })
    if (ctl === my) d.ai = out
  } catch (e) {
    const err = toAiError(e)
    if (ctl === my && err.kind !== 'aborted') notify.add(err.message, 'error')
  } finally {
    if (ctl === my) { ctl = null; busy.value = false }
  }
}
const lines = computed(() => (['points', 'tips'] as const).flatMap(k => (d.ai?.[k] || []).filter(x => placed.value.includes(x.id))
  .map(x => ({ key: `${k}:${x.id}`, kind: k, id: x.id, text: x.text, at: `${f.nameOf(x.id)}・${k === 'tips' ? '提醒' : '參觀重點'}` }))))
const mealText = (key: string) => { const m = f.meals.value.find(x => x.key === key); return m ? `${f.date(m.day)} ${m.meal === 'lunch' ? '午餐' : '晚餐'}，在「${m.near}」附近` : '這一餐的時間改過了' }
watch(() => d.ai, a => {
  food.value = Object.fromEntries((a?.food || []).map(g => [g.id, 0]))
  take.value = Object.fromEntries(lines.value.map(x => [x.key, true]))
}, { immediate: true })
const count = computed(() => Object.values(food.value).filter(k => k >= 0).length + lines.value.filter(x => take.value[x.key]).length)
const apply = () => {
  d.ai?.food.forEach(g => { const o = g.options[food.value[g.id]]; if (o) d.notes.food[g.id] = o })
  lines.value.forEach(x => { if (take.value[x.key]) d.notes[x.kind][x.id] = x.text })
  f.say(`補了 ${count.value} 項`)
  d.ai = null
}
</script>
