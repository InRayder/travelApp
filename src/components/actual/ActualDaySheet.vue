<template>
  <!-- 補記一天：每一站去了沒、幾點到、幾點走；今天頁和旅程回顧共用 -->
  <TodaySheet :isOpen="isOpen" :title="`${day?.dateStr.split(' ')[0] || '這天'} 實際怎麼走`" scope="me" data-test="sheet-actual" @close="emit('close')">
    <p class="text-sm text-[#55504A]">時間不記得可以空著。{{ note }}</p>
    <button v-if="blank.length" type="button" class="mt-3 w-full h-11 rounded-2xl bg-[#F3ECDA] font-bold text-sm" data-test="actual-all" @click="allVisited">{{ blank.length === events.length ? '每一站都去了' : `剩下 ${blank.length} 站都去了` }}</button>
    <ul class="mt-2">
      <li v-for="e in events" :key="e.id" class="py-3 border-b border-[#EDE6D3]" :data-test="`actual-row-${e.id}`">
        <div class="flex items-center gap-2">
          <div class="flex-1 min-w-0">
            <div class="font-bold text-[15px] leading-snug" :class="st(e) === 'skipped' ? 'line-through text-[#7A7568]' : ''">{{ e.title }}</div>
            <div class="text-[13px] text-[#6E695F] tabular-nums">計畫 {{ rec(e)?.p || e.time }}<template v-if="late(e) !== null">・<b :class="late(e)! > ON_TIME ? 'text-[#B5473A]' : 'text-[#2F6B33]'">{{ lateText(late(e)!) }}</b></template></div>
          </div>
          <div class="shrink-0 flex rounded-xl overflow-hidden border border-[#D8CFBA]" role="group" :aria-label="`${e.title} 去了沒`">
            <button type="button" class="h-11 px-3.5 text-sm font-bold" :class="st(e) === 'visited' ? 'bg-[#2E2C29] text-white' : 'bg-white'" :aria-pressed="st(e) === 'visited'" @click="toggle(e, 'visited')">去了</button>
            <button type="button" class="h-11 px-3.5 text-sm font-bold border-l border-[#D8CFBA]" :class="st(e) === 'skipped' ? 'bg-[#2E2C29] text-white' : 'bg-white'" :aria-pressed="st(e) === 'skipped'" @click="toggle(e, 'skipped')">沒去</button>
          </div>
        </div>
        <div v-if="st(e) === 'visited'" class="mt-2 grid grid-cols-2 gap-2">
          <label class="text-[13px] text-[#6E695F]">幾點到<input type="time" :value="rec(e)?.a || ''" class="mt-0.5 block w-full h-11 px-3 rounded-xl border border-[#D8CFBA] bg-white text-base text-[#33312D]" data-test="actual-arrive" @change="time(e, 'a', $event)" /></label>
          <label class="text-[13px] text-[#6E695F]">幾點離開<input type="time" :value="rec(e)?.l || ''" class="mt-0.5 block w-full h-11 px-3 rounded-xl border border-[#D8CFBA] bg-white text-base text-[#33312D]" data-test="actual-leave" @change="time(e, 'l', $event)" /></label>
          <p v-if="leftTooEarly(rec(e))" class="col-span-2 text-[13px] font-bold text-[#B5473A]" role="alert" data-test="actual-leave-early">離開比到達早，看看上午下午有沒有選錯。改好之前，這一站的停留和交通不算。</p>
        </div>
        <button v-else-if="st(e) === 'skipped' && canPutBack(e)" type="button" class="mt-2 h-11 px-3.5 rounded-xl bg-[#F3ECDA] text-sm font-bold" data-test="actual-put-back" @click="putBack(e)">把「{{ e.linkedGuide }}」放回想去</button>
      </li>
      <li v-for="x in extras" :key="x.id" class="py-3 border-b border-[#EDE6D3] flex items-center gap-2">
        <div class="flex-1 min-w-0">
          <div class="font-bold text-[15px] truncate">{{ x.t }}</div>
          <div class="text-[13px] text-[#6E695F]">行程上沒有{{ x.a ? `・${x.a} 到` : '' }}</div>
        </div>
        <button type="button" class="shrink-0 w-11 h-11 rounded-full text-[#6E695F]" :aria-label="`刪掉 ${x.t}`" @click="emit('set', x.id, null)"><font-awesome-icon icon="fa-solid fa-times" /></button>
      </li>
    </ul>
    <form class="mt-3" @submit.prevent="addExtra">
      <div class="text-sm font-bold">多去了別的地方？</div>
      <div class="mt-1.5 flex gap-2">
        <input v-model="name" maxlength="60" aria-label="去了哪裡" placeholder="地名" class="flex-1 min-w-0 h-11 px-3 rounded-xl border border-[#D8CFBA] bg-white text-base" data-test="actual-extra-name" />
        <input v-model="at" type="time" aria-label="幾點到，可以不填" class="w-[6.5rem] h-11 px-2 rounded-xl border border-[#D8CFBA] bg-white text-base" />
        <button type="submit" class="h-11 px-4 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-40" :disabled="!name.trim()" data-test="actual-extra-add">加</button>
      </div>
    </form>
    <button type="button" class="mt-4 w-full h-12 rounded-2xl bg-[#E6B422] font-black" data-test="actual-done" @click="emit('close')">好了</button>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import TodaySheet from '../today/TodaySheet.vue'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'
import type { Day, Event } from '../../stores/types'
import { isHm, lateText, leftTooEarly, minutesLate, ON_TIME, recorded, type ActualStop, type ActualStops } from '../../utils/actual'

const props = defineProps<{ isOpen: boolean; day: Day | null; date: string; stops: ActualStops; /** 預覽：只是試試，不動攻略 */ demo?: boolean }>()
const emit = defineEmits<{ close: []; set: [id: string, stop: Omit<ActualStop, 'at'> | null] }>()
const store = useTripStore()

const events = computed(() => [...(props.day?.events || [])].filter(e => e.id).sort((a, b) => a.time.localeCompare(b.time)))
const rec = (e: Event) => { const r = props.stops[e.id!]; return recorded(r) ? r : null }
const st = (e: Event) => rec(e)?.s
const late = (e: Event) => { const r = rec(e), plan = r?.p || e.time; return r?.a && plan ? minutesLate(plan, r.a) : null }
const blank = computed(() => events.value.filter(e => !rec(e)))
const note = computed(() => (props.demo ? '現在是預覽，不會存起來。' : '只有你自己看得到。'))
const base = (e: Event): Omit<ActualStop, 'at' | 's'> => ({ by: 'manual', d: props.date, p: rec(e)?.p || e.time, t: e.title, c: e.category })

function toggle(e: Event, s: 'visited' | 'skipped') {
  emit('set', e.id!, st(e) === s ? null : { ...base(e), s })
}
function time(e: Event, k: 'a' | 'l', ev: globalThis.Event) {
  const r = rec(e), v = (ev.target as HTMLInputElement).value
  if (!r) return
  const { at: _at, ...rest } = r, next = { ...rest }
  if (isHm(v)) next[k] = v
  else delete next[k]
  emit('set', e.id!, next)
}
const allVisited = () => blank.value.forEach(e => emit('set', e.id!, { ...base(e), s: 'visited' }))

// 沒去的地方放回攻略的「想去」，回顧的「下次還想去」就會列出來
const guideOf = (e: Event) => (e.linkedGuide ? store.attractionGuides[e.linkedGuide] : undefined)
const canPutBack = (e: Event) => !props.demo && store.canEditTrip && !!guideOf(e) && guideOf(e)!.status !== 'want_to_go'
function putBack(e: Event) {
  store.updateGuide(e.linkedGuide!, { ...guideOf(e)!, status: 'want_to_go' })
  useNotificationStore().add(`「${e.linkedGuide}」放回想去了`, 'success')
}

// 行程上沒有的地方
const name = ref(''), at = ref('')
watch(() => props.isOpen, () => { name.value = ''; at.value = '' })
const extras = computed(() => {
  const planned = new Set(store.days.flatMap(d => d.events || []).map(e => e.id))
  return Object.entries(props.stops).filter(([id, r]) => r.s === 'visited' && r.d === props.date && !planned.has(id)).map(([id, r]) => ({ id, ...r }))
})
function addExtra() {
  const t = name.value.trim()
  if (!t) return
  emit('set', `x_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, { s: 'visited', by: 'manual', d: props.date, t, x: true, ...(isHm(at.value) ? { a: at.value } : {}) })
  name.value = ''
  at.value = ''
}
</script>
