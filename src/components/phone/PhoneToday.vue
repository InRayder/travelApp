<template>
  <!-- 手機「今天」的上半部：三格重點、進度，和一站一張的大卡片（左右滑） -->
  <div class="-mx-3.5" data-tour="today" data-test="phone-today">
    <div class="px-3.5 grid grid-flow-col auto-cols-fr gap-2">
      <button v-for="g in glances" :key="g.id" type="button" class="min-w-0 px-2.5 py-1.5 rounded-2xl bg-[#F3ECDA] text-left" :class="short ? 'min-h-[50px]' : 'min-h-[70px]'" :data-test="`today-${g.id}`" @click="g.act()">
        <span class="flex items-center gap-1.5 text-xs text-[#6A645A] whitespace-nowrap"><font-awesome-icon :icon="g.icon" />{{ g.label }}</span>
        <b class="block text-[17px] leading-tight font-black truncate tabular-nums">{{ g.value }}</b>
        <span v-if="!short" class="block text-xs text-[#6A645A] truncate">{{ g.sub }}</span>
      </button>
    </div>

    <div v-if="events.length" class="px-3.5 flex gap-1" role="group" aria-label="今天的每一站" data-test="today-progress">
      <button v-for="(e, i) in events" :key="e.id || i" type="button" class="flex-1 h-7 flex items-center" :aria-label="`第 ${i + 1} 站 ${e.title}`" :aria-current="i === sel" @click="to(i)">
        <i class="w-full rounded-full" :class="[i === sel ? 'h-2' : 'h-[5px]', i === sel ? 'bg-[#2E2C29]' : recOf(e) ? 'bg-[#7FA87F]' : 'bg-[#DDD3BB]']"></i>
      </button>
    </div>
    <div v-else class="h-2.5"></div>

    <div ref="deck" class="deck flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory overscroll-x-contain px-[18px]" :class="{ 'is-tight': height < 400 }" :style="{ height: height + 'px', '--card-h': height + 'px' }" data-test="today-deck" @scroll.passive="onScroll" @scrollend.passive="settle">
      <article v-for="(e, i) in events" :key="e.id || i" class="card ap-scene" :class="{ 'ap-rest': i !== live || !awake, 'td-on': jumping && i === sel }" :style="{ background: art(e).bg, color: art(e).ink }" :aria-label="e.title" :data-stop="e.id" :data-test="e === next ? 'today-next' : 'today-card'">
        <div class="relative z-[1] px-4 pt-3.5 pointer-events-none">
          <span class="text-[15px] font-bold tabular-nums">{{ e === next ? '下一站・' : e === nowNext.current ? '現在・' : '' }}{{ time(e.time) }}{{ e.endTime ? `–${time(e.endTime)}` : '' }}</span>
          <h2 class="title font-black line-clamp-2 break-words">{{ e.title }}</h2>
          <p v-if="note(e)" class="text-[15px] truncate" data-test="today-hero-note">{{ note(e) }}</p>
          <span v-if="chip(e)" class="chip" :class="e === next && near && canCheckIn ? 'outline-3 outline-[#2E2C29]' : ''" :data-test="e === next ? 'today-leave' : 'today-chip'">{{ chip(e) }}</span>
        </div>
        <div class="relative mt-auto px-3 pb-3">
          <CardScene v-if="drawn(i)" :art="dress(art(e).art)" />
          <button type="button" class="jump" aria-label="讓阿琵跳一下" data-test="today-jump" @click="jump"></button>
          <div class="relative flex flex-col gap-2 pointer-events-none *:pointer-events-auto">
            <div class="flex gap-1.5 flex-wrap">
              <PassButton v-if="passOf(e)" :pass="passOf(e)!" />
              <component :is="l.url ? 'a' : 'button'" v-for="l in linksOf(e).slice(0, (height < 400 ? 3 : 4) - (passOf(e) ? 1 : 0))" :key="l.id" v-bind="l.url ? { href: l.url, target: '_blank', rel: 'noopener' } : { type: 'button' }" class="pill" :data-test="`stop-${l.id}`" @click="l.act?.()"><font-awesome-icon :icon="l.icon" class="text-xs" />{{ l.label }}</component>
              <button v-if="canCheckIn && nowNext.here && e === nowNext.current && !recOf(e)?.l" type="button" class="pill" data-test="today-left" @click="left(e)">離開了</button>
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              <button type="button" class="act" data-test="today-how" @click="openSheet('how', { day: dayIndex, event: e })"><font-awesome-icon icon="fa-solid fa-route" />怎麼去</button>
              <button type="button" class="act" :class="ticketsOf(e.id).length ? 'is-dark' : ''" :aria-label="ticketLabel(e)" data-test="today-ticket" @click="openTickets(e)"><font-awesome-icon icon="fa-solid fa-qrcode" />{{ ticketsOf(e.id).length ? '票券' : '放票券' }}</button>
              <button type="button" class="act" data-test="today-expense" @click="pay(e)"><font-awesome-icon icon="fa-solid fa-calculator" />記帳</button>
            </div>
            <template v-if="canCheckIn && e.id">
              <button v-if="recOf(e)" type="button" class="big bg-[#2F6B33] text-white text-[16px]" data-test="today-arrived" @click="arrivedId = e.id!"><font-awesome-icon icon="fa-solid fa-check" class="mr-2" />{{ doneText(e) }}</button>
              <button v-else type="button" class="big bg-[#E6B422] text-[#2E2C29] text-[21px]" :aria-label="`到${e.title}了`" data-test="today-arrive" @click="arrive(e)">到了</button>
            </template>
          </div>
        </div>
      </article>

      <article class="card ap-scene" :class="{ 'ap-rest': live !== events.length || !awake }" :style="{ background: end.bg, color: end.ink }" data-test="today-end">
        <div class="relative z-[1] px-4 pt-3.5">
          <span class="text-[15px] font-bold">{{ !events.length ? '今天沒有排行程' : todo ? `還有 ${todo} 站沒走` : '今天走完了' }}</span>
          <h2 class="title font-black">{{ lastDay ? '回家囉' : !events.length || !todo ? '好好休息' : '走完就休息' }}</h2>
          <p class="text-[15px] line-clamp-2">{{ lastDay ? '這趟的回顧可以看了' : tomorrowFirst ? `明天 ${time(tomorrowFirst.time)} ${tomorrowFirst.title}` : '明天還沒排行程' }}</p>
        </div>
        <div class="relative mt-auto px-3 pb-3">
          <CardScene v-if="drawn(events.length)" :art="dress(end.art)" />
          <RouterLink :to="lastDay ? '/recap' : { path: '/', query: { day: String(events.length ? dayIndex + 1 : dayIndex) } }" class="relative big bg-[#E6B422] text-[#2E2C29] text-[17px] flex items-center justify-center" data-test="today-plan">{{ lastDay ? '看回顧' : events.length ? '看明天的行程' : '看行程' }}</RouterLink>
        </div>
      </article>
    </div>

    <div class="h-10 flex items-center justify-center gap-2 text-sm font-bold text-[#6A645A]"><font-awesome-icon icon="fa-solid fa-chevron-down" class="text-xs" />往下捲，今天的其他</div>

    <WeatherSheet :isOpen="sheet === 'weather'" :weather="weather" :now="now" @close="sheet = ''" />
    <TodaySheet :isOpen="sheet === 'train'" title="回住宿的末班車" data-test="sheet-train" @close="sheet = ''">
      <LastTrainCard :dayIndex="dayIndex" :stay="stay" :isoDate="isoDate" :place="store.destination.placeZh || store.destination.city || store.destination.country" :canEdit="store.canEditTrip" :aiAvailable="ai" />
    </TodaySheet>
    <StaySheet :isOpen="sheet === 'stay'" :stay="stay || checkout" @close="sheet = ''" />
    <ArrivedSheet :isOpen="!!arrivedId" :event="arrivedEvent" :rec="arrivedEvent && recOf(arrivedEvent)" :demo="demo" @close="arrivedId = ''" @time="v => arrivedEvent && emit('arrive', arrivedEvent, v)" @undo="undoArrived" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { useOnScreen } from '../../composables/useOnScreen'
import { buzz, openSheet, phoneToast } from '../../composables/usePhone'
import { openTickets, ticketLabel } from '../../composables/useTickets'
import { useHomeApei } from '../../composables/useHomeApei'
import { ticketsOf } from '../../services/tickets'
import type { DayWeather } from '../../services/weather'
import { useTripStore } from '../../stores/trip'
import type { Day, Event } from '../../stores/types'
import { hm, lateText, minutesLate, recorded, type ActualStops, type LiveNext } from '../../utils/actual'
import { sceneOf } from '../../utils/heroScene'
import { nextChip } from '../../utils/nextChip'
import { skyOf } from '../../utils/navAvatar'
import { checkoutStay, departureTime } from '../../utils/today'
import { getTransportIcon, legMinutes, legTitle, minutesText } from '../../utils/transportDisplay'
import { TD_HERO } from '../today/art'
import ArrivedSheet from '../today/ArrivedSheet.vue'
import LastTrainCard from '../today/LastTrainCard.vue'
import { PLACE_SCENES } from '../today/placeScenes'
import StaySheet from '../today/StaySheet.vue'
import TodaySheet from '../today/TodaySheet.vue'
import WeatherSheet from '../today/WeatherSheet.vue'
import { useTabletItinerary } from '../tablet/useTabletItinerary'
import CardScene from './CardScene.vue'
import PassButton from './PassButton.vue'
import { useStopLinks } from './useStopLinks'
import '../mascot/mascot.css'
import '../today/bento.css'

const props = defineProps<{
  dayIndex: number
  day: Day
  isoDate: string
  now: Date
  /** 依時間排好的站 */
  events: Event[]
  nowNext: LiveNext
  weather: DayWeather | null
  stay: Event | null
  tomorrowFirst: Event | null
  stops: ActualStops
  /** 能不能按「到了」（旅途中，或出發前的預覽） */
  canCheckIn: boolean
  /** 預覽：按了不會存 */
  demo: boolean
  /** 走到下一站附近了 */
  near: boolean
}>()
const emit = defineEmits<{ arrive: [e: Event, time: string]; leave: [e: Event]; undo: [e: Event] }>()

const store = useTripStore()
const ai = useAiAvailable()
const linksOf = useStopLinks()
const { dress } = useHomeApei()
const { time } = useTabletItinerary()
const next = computed(() => props.nowNext.next)
const lastDay = computed(() => props.dayIndex === store.days.length - 1)
const recOf = (e: Event) => { const r = e.id ? props.stops[e.id] : undefined; return recorded(r) ? r : null }
const passOf = (e: Event) => { const t = e.transports?.find(x => store.passes.some(p => p.id === x.passId)); return t && store.passes.find(p => p.id === t.passId) }
/** 還沒走的站：沒記過，而且時間還沒過 */
const todo = computed(() => next.value ? props.events.filter((e, i) => !recOf(e) && i >= props.events.indexOf(next.value!)).length : 0)

// ---- 上面三格 ----
const sheet = ref<'' | 'weather' | 'train' | 'stay'>('')
watch(() => props.dayIndex, () => { sheet.value = ''; arrivedId.value = '' })
const checkout = computed(() => checkoutStay(store.days, props.isoDate))
const flightHome = computed(() => lastDay.value ? [...props.events].reverse().find(e => e.category === 'flight') || null : null)
const glances = computed(() => {
  const w = props.weather, kind = w && skyOf(w), lt = props.day.lastTrain, f = flightHome.value
  const wet = w?.hours.find(h => h.rain !== null && h.rain >= 50 && h.hour >= props.now.getHours())
  const list = [{
    id: 'weather', icon: kind === 'snow' ? 'fa-solid fa-snowflake' : kind === 'rain' ? 'fa-solid fa-cloud-rain' : kind === 'clear' ? 'fa-solid fa-sun' : 'fa-solid fa-cloud-sun',
    label: '天氣', value: w ? `${w.min}–${w.max}°` : '還不知道', sub: !w ? '看原因' : wet ? `${wet.hour} 點可能下${kind === 'snow' ? '雪' : '雨'}` : w.label, act: () => { sheet.value = 'weather' },
  }]
  if (f) list.push({ id: 'flight', icon: getTransportIcon('flight'), label: '回程班機', value: time(f.time), sub: departureTime(f) !== f.time ? `${time(departureTime(f))} 出發` : f.title, act: () => openSheet('how', { day: props.dayIndex, event: f }) })
  else if (props.stay || lt) list.push({ id: 'train', icon: 'fa-solid fa-train-subway', label: '末班車', value: lt ? time(lt.time) : '還沒查', sub: lt ? '回住宿' : '先查好才安心', act: () => { sheet.value = 'train' } })
  if (props.stay) list.push({ id: 'stay', icon: 'fa-solid fa-bed', label: '今晚住', value: props.stay.title, sub: props.stay.location || '看怎麼回去', act: () => { sheet.value = 'stay' } })
  else if (checkout.value) list.push({ id: 'checkout', icon: 'fa-solid fa-suitcase-rolling', label: '退房', value: `${time(checkout.value.stayInfo?.checkOut || '11:00')} 前`, sub: checkout.value.title, act: () => { sheet.value = 'stay' } })
  return list
})

// ---- 一站一張 ----
const art = (e: Event) => { const s = sceneOf(e); return s === 'sea' ? { bg: '#CFE6EE', ink: '#20303A', art: TD_HERO } : PLACE_SCENES[s] }
const end = PLACE_SCENES.night
const note = (e: Event) => {
  const t = e.transports?.[0]
  if (e !== next.value || !t) return e.location || ''
  return [legTitle(t), t.platform && `${t.platform} 號月台`].filter(Boolean).join('，')
}
const chip = (e: Event) => {
  if (e === next.value) return nextChip(e, props.now, props.nowNext.leaveInMinutes, props.near && props.canCheckIn)
  if (recOf(e)) return ''
  const out = departureTime(e), min = (e.transports || []).reduce((n, t) => n + legMinutes(t), 0)
  return out !== e.time ? `${time(out)} 出發${min ? `・路上 ${minutesText(min)}` : ''}` : ''
}
const doneText = (e: Event) => {
  const r = recOf(e)!, late = r.a && (r.p || e.time) ? minutesLate(r.p || e.time, r.a) : null
  return r.s === 'skipped' ? '沒去' : r.a ? `${time(r.a)} 到${late !== null ? `・${lateText(late)}` : ''}` : '去過了'
}
const pay = (e: Event) => { if (store.guardExpense()) openSheet('expense', { day: props.dayIndex, event: e }) }

const deck = ref<HTMLElement | null>(null)
const awake = useOnScreen(deck)
/** 一開始就停在下一站；都走完了停在最後那張 */
const start = () => { const { next: n, current } = props.nowNext, i = n ? props.events.indexOf(n) : current ? props.events.indexOf(current) : -1; return i < 0 ? props.events.length : i }
const sel = ref(start())
const step = () => { const [a, b] = Array.from(deck.value?.children || []) as HTMLElement[]; return a && b ? b.offsetLeft - a.offsetLeft : 1 }
/** 會動的那一張，滑動停下來才換。滑到一半就開關動畫、換插圖，手機要重畫一大堆圖層，畫面會閃 */
const live = ref(sel.value)
/** 滑到第幾張，1.4 是第 1、2 張之間 */
const pos = ref(sel.value)
/** 先畫好左右各一張；一口氣滑過好幾張時，露出來的也要有圖 */
const drawn = (i: number) => Math.abs(i - live.value) <= 1 || Math.abs(i - pos.value) < .98
const NATIVE_END = 'onscrollend' in window
let idle: ReturnType<typeof setTimeout> | undefined
const settle = () => { clearTimeout(idle); live.value = pos.value = sel.value }
const settleIn = (ms: number) => { clearTimeout(idle); idle = setTimeout(settle, ms) }
const to = (i: number, behavior: ScrollBehavior = 'smooth') => {
  sel.value = i
  deck.value?.scrollTo?.({ left: step() * i, behavior })
  // 本來就在那一張不會有滑動事件，所以也自己收尾
  if (behavior === 'auto') settle()
  else settleIn(1000)
}
const onScroll = () => {
  if (!deck.value) return
  pos.value = Math.max(0, Math.min(props.events.length, deck.value.scrollLeft / step()))
  sel.value = Math.round(pos.value)
  // 舊手機沒有 scrollend，停一下就當作滑完
  if (NATIVE_END) clearTimeout(idle)
  else settleIn(160)
}

// ---- 到了：跳一下，再滑到下一站。阿琵的快速動作按的也一樣 ----
const jumping = ref(false)
const timers: ReturnType<typeof setTimeout>[] = []
const jump = () => { if (jumping.value) return; jumping.value = true; timers.push(setTimeout(() => { jumping.value = false }, 1150)) }
function arrive(e: Event) {
  const a = hm(props.now)
  emit('arrive', e, a)
  jump()
  buzz(15)
  phoneToast(`到${e.title}了，${a}${props.demo ? '（試試看，不會存）' : ''}`, () => emit('undo', e))
}
function left(e: Event) {
  emit('leave', e)
  phoneToast(`離開${e.title}了`)
}
watch(() => props.nowNext.next?.id || '', (_id, was) => {
  const old = props.events.findIndex(e => e.id === was)
  // 正在看別張就不要拉走
  if (sel.value === (was ? old : props.events.length)) timers.push(setTimeout(() => { if (sel.value === (was ? old : props.events.length)) to(start()) }, 800))
})
watch(() => [props.dayIndex, store.id], () => nextTick(() => to(start(), 'auto')))
const arrivedId = ref('')
const arrivedEvent = computed(() => props.events.find(e => e.id && e.id === arrivedId.value) || null)
const undoArrived = () => { if (arrivedEvent.value) emit('undo', arrivedEvent.value); arrivedId.value = '' }

// ---- 大卡片剛好放滿第一個畫面，下面露出一點提示可以往下捲 ----
const height = ref(440)
/** 畫面很矮（iPhone Duo 合起來、舊的小手機）：上面三格收成兩行，卡片縮到選單上面，「到了」才按得到 */
const short = ref(false)
const NAV = 88
let watcher: ResizeObserver | undefined
function measure() {
  const page = deck.value?.closest<HTMLElement>('[data-test="today-view"]')
  if (!page || !deck.value || !page.clientHeight) return
  short.value = page.clientHeight < 620
  const top = deck.value.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop
  const room = Math.round(page.clientHeight - top)
  height.value = Math.max(short.value ? 286 : 330, room - 134, Math.min(330, room - NAV))
}
onMounted(() => {
  measure()
  void nextTick(() => to(sel.value, 'auto'))
  const page = deck.value?.closest('[data-test="today-view"]')
  if (page && 'ResizeObserver' in window) {
    watcher = new ResizeObserver(() => measure())
    watcher.observe(page)
    if (page.firstElementChild) watcher.observe(page.firstElementChild)
  }
})
onBeforeUnmount(() => { watcher?.disconnect(); clearTimeout(idle); timers.forEach(clearTimeout) })
</script>

<style scoped>
.card { container-type: inline-size; position: relative; flex: 0 0 calc(100% - 12px); scroll-snap-align: center; border-radius: 26px; overflow: hidden; display: flex; flex-direction: column; }
.jump { position: absolute; left: 40%; bottom: calc(100% - 4cqw); width: 42%; height: 34cqw; border-radius: 24px; }
.title { font-size: 29px; line-height: 1.2; }
.is-tight .title { font-size: 23px; }
.chip { display: inline-block; margin-top: 6px; padding: 5px 13px; border-radius: 13px; background: #FFFDF6; color: #2E2C29; font-size: 17px; font-weight: 900; font-variant-numeric: tabular-nums; }
.is-tight .chip { font-size: 15px; }
.pill { height: 44px; padding: 0 14px; border-radius: 14px; background: #FFFDF6; color: #2E2C29; font-size: 14px; font-weight: 700; display: flex; align-items: center; gap: 6px; white-space: nowrap; }
.act { height: 48px; border-radius: 15px; background: rgba(255, 253, 246, .94); color: #2E2C29; font-size: 15px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 7px; white-space: nowrap; }
.act.is-dark { background: #2E2C29; color: #FFFDF6; }
.big { width: 100%; height: 58px; border-radius: 17px; font-weight: 900; }
.is-tight .big { height: 50px; }
.deck { scrollbar-width: none; }
</style>
