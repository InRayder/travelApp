<template>
  <!-- 時間軸的一站：上面一行是怎麼過來的，點一下展開每一段；下面是這一站，點開才有按鈕 -->
  <div class="stop" :data-i="index" :data-stop="item.id">
    <div v-if="legs.before.length" class="ml-[54px]">
      <div class="flex items-center">
        <button type="button" class="leg" :aria-expanded="legOpen" data-tour="transport" data-test="leg" @click="emit('toggle-leg')">
          <font-awesome-icon :icon="getTransportIcon(legs.before[0].type)" class="shrink-0 text-xs" />
          <span class="truncate">{{ legText }}</span>
          <font-awesome-icon :icon="legOpen ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="shrink-0 text-[11px] opacity-70" />
        </button>
        <PassButton v-if="legPass && !legOpen" :pass="legPass" />
      </div>
      <LegLines v-if="legOpen" :legs="legs.before" :currency="item.currency" passes class="mb-1.5 ml-3" />
    </div>
    <button v-else-if="index && !legs.own.length && canEdit" type="button" class="leg ml-[54px]" data-tour="transport" data-test="leg-empty" @click="emit('edit', true)">
      <font-awesome-icon icon="fa-solid fa-route" class="text-xs" />交通還沒填<font-awesome-icon icon="fa-solid fa-plus" class="text-xs" />
    </button>
    <div v-else-if="index" class="h-1.5"></div>

    <div class="row" :class="{ 'is-done': done, 'is-next': next }" data-row data-tour="event">
      <div class="under"><span><font-awesome-icon :icon="done ? 'fa-solid fa-rotate-left' : 'fa-solid fa-check'" />{{ done ? '還沒到' : '到了' }}</span><span>{{ leftLabel }}<font-awesome-icon :icon="leftIcon" /></span></div>
      <article class="card" :class="conflict ? 'outline-2 outline-red-500 -outline-offset-1' : ''" :aria-label="item.title">
        <div class="flex items-center">
          <button type="button" class="top" data-grip :aria-expanded="open" data-test="stop-top" @click="emit('toggle')">
            <span class="w-11 shrink-0 tabular-nums leading-tight"><b class="block text-[15px]" :class="conflict ? 'text-red-600' : ''">{{ time(item.time) }}</b><span v-if="item.endTime" class="block text-xs text-[#6A645A]">{{ time(item.endTime) }}</span></span>
            <span class="w-8 h-8 shrink-0 rounded-[11px] grid place-items-center text-sm" :style="{ background: done ? '#E4DECF' : catTint(item.category) }"><font-awesome-icon :icon="done ? 'fa-solid fa-check' : icon" /></span>
            <span class="flex-1 min-w-0">
              <b class="block text-base leading-snug" :class="[open ? 'break-words' : 'truncate', done ? 'font-bold text-[#6A645A]' : '']">{{ item.title }}</b>
              <span class="block text-[13px] text-[#6A645A]" :class="open ? 'break-words' : 'truncate'">{{ sub }}</span>
            </span>
            <span v-if="rec" class="shrink-0 text-[13px] font-bold text-[#2F6B33] tabular-nums">{{ rec.s === 'skipped' ? '沒去' : rec.a ? `${rec.a} 到` : '去了' }}</span>
            <span v-else-if="todo" class="shrink-0 px-2 py-0.5 rounded-full text-[13px] font-bold" :class="BADGE_TONE[todo.tone]">待訂</span>
            <font-awesome-icon v-if="tickets.length" icon="fa-solid fa-qrcode" class="shrink-0 text-sm text-[#8A6A00]" />
          </button>
          <PassButton v-if="ownPass" :pass="ownPass" class="mr-2.5" />
        </div>

        <div v-if="open" class="px-2.5 pb-2.5 flex flex-col gap-2" data-test="stop-open">
          <div v-if="kind || badges.length || item.cost > 0" class="flex flex-wrap items-center gap-1.5">
            <KindChip v-if="kind" data-tour="kind" :kind="kind" button @click.stop="emit('kinds')" />
            <span v-for="b in badges" :key="b.text" class="text-xs font-bold px-2 py-1 rounded-full" :class="BADGE_TONE[b.tone]" data-test="booking-badge">{{ b.text }}</span>
            <span v-if="item.cost > 0" class="ml-auto text-[13px] font-bold tabular-nums">{{ costText }}<span v-if="converted" class="font-normal text-[#6A645A]"> ≈ {{ converted }}</span></span>
          </div>
          <LegLines v-if="legs.own.length" :legs="legs.own" :currency="item.currency" class="ml-1.5" />
          <TabletStayInfo v-if="item.category === 'stay' && item.stayInfo" :info="item.stayInfo" />
          <p v-if="item.notes" class="px-3 py-2 rounded-xl bg-[#F6F2E6] text-sm whitespace-pre-line break-words">{{ item.notes }}</p>
          <div v-if="links.length" class="flex flex-wrap gap-1.5" data-test="stop-links">
            <component :is="l.url ? 'a' : 'button'" v-for="l in links" :key="l.id" v-bind="l.url ? { href: l.url, target: '_blank', rel: 'noopener' } : { type: 'button' }" class="link" :data-test="`stop-${l.id}`" @click="l.act?.()"><font-awesome-icon :icon="l.icon" />{{ l.label }}</component>
          </div>
          <div class="grid grid-cols-4 gap-1.5">
            <button type="button" class="act" data-test="stop-how" @click="emit('how')"><font-awesome-icon icon="fa-solid fa-route" />怎麼去</button>
            <button type="button" class="act" data-test="stop-tickets" :aria-label="ticketLabel(item)" @click="openTickets(item)"><font-awesome-icon icon="fa-solid fa-qrcode" />{{ tickets.length ? '票券' : '放票券' }}</button>
            <button type="button" class="act" data-test="stop-expense" @click="emit('open-expense')"><font-awesome-icon icon="fa-solid fa-calculator" />記一筆</button>
            <button type="button" class="act" data-test="stop-edit" @click="emit('edit', false)"><font-awesome-icon icon="fa-solid fa-pen" />編輯</button>
          </div>
          <button v-if="canMark" type="button" class="h-[50px] rounded-[13px] text-[17px] font-black" :class="done ? 'bg-[#F3ECDA] text-[15px]' : 'bg-[#E6B422]'" data-test="stop-arrive" @click="emit('arrive')">{{ done ? '改回還沒到' : '到了' }}</button>
          <button v-if="canEdit" type="button" class="h-11 rounded-[13px] border-[1.5px] border-dashed border-[#CFC6AF] text-sm font-bold text-[#6A645A]" data-test="stop-insert" @click="emit('insert')">＋ 在這站後面加一站</button>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { openAiSnap } from '../../composables/useAiSnap'
import { openTickets, ticketLabel } from '../../composables/useTickets'
import { ticketsOf } from '../../services/tickets'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import type { ActualStop } from '../../utils/actual'
import { BADGE_TONE, bookingBadges } from '../../utils/booking'
import { webUrl } from '../../utils/discounts'
import { placeLink } from '../../utils/foodLink'
import { kindOf } from '../../utils/placeKind'
import { convertAmount } from '../../utils/eventForm'
import { localIsoDate } from '../../utils/today'
import { fareText, getTransportIcon, legArrival, legMinutes, legTitle, minutesText, splitLegs } from '../../utils/transportDisplay'
import KindChip from '../kind/KindChip.vue'
import TabletStayInfo from '../tablet/TabletStayInfo.vue'
import { useTabletItinerary } from '../tablet/useTabletItinerary'
import LegLines from './LegLines.vue'
import PassButton from './PassButton.vue'
import { catTint } from './tint'

const props = defineProps<{
  item: Event
  index: number
  open: boolean
  legOpen: boolean
  /** 旅途中的下一站 */
  next: boolean
  rec: ActualStop | null
  conflict: boolean
  canMark: boolean
  leftLabel: string
  leftIcon: string
}>()
const emit = defineEmits<{
  toggle: []; 'toggle-leg': []; arrive: []; how: []; insert: []; kinds: []
  edit: [transport: boolean]; 'open-expense': []; 'open-guide': []; 'open-discount': []
}>()

const store = useTripStore()
const ai = useAiAvailable()
const { time, guideKey, categoryIcon } = useTabletItinerary()
const canEdit = computed(() => store.canEditTrip)
const done = computed(() => !!props.rec)
const icon = computed(() => categoryIcon(props.item.category))

const legs = computed(() => splitLegs(props.item))
const legText = computed(() => {
  const list = legs.value.before, min = list.reduce((n, t) => n + legMinutes(t), 0)
  return [`${legTitle(list[0])}${list.length > 1 ? ` 等 ${list.length} 段` : ''}`, min && minutesText(min)].filter(Boolean).join('・')
})
const passIn = (list: Event['transports']) => { const t = list?.find(x => x.passId && store.passes.some(p => p.id === x.passId)); return t && store.passes.find(p => p.id === t.passId) }
const legPass = computed(() => passIn(legs.value.before))
const ownPass = computed(() => passIn(legs.value.own))

const sub = computed(() => {
  const t = legs.value.own[0]
  return [t?.dep && legArrival(t) && `${time(t.dep)}→${time(legArrival(t))}`, props.item.location].filter(Boolean).join('・')
})
const tickets = computed(() => ticketsOf(props.item.id))
const badges = computed(() => bookingBadges(props.item.booking, localIsoDate(new Date())))
const todo = computed(() => props.item.booking?.status === 'todo' ? badges.value[0] : null)
const kind = computed(() => kindOf(props.item))
const costText = computed(() => fareText(props.item.cost, props.item.currency, store))
const converted = computed(() => {
  const from = props.item.currency || store.settings.currency, to = store.settings.currency
  return from === to ? '' : `${store.currencies[to]?.symbol || ''}${Math.round(convertAmount(props.item.cost, from, to, store.currencies)).toLocaleString()}`
})

type Link = { id: string; label: string; icon: string; url?: string; act?: () => void }
/** 有資料才出現的連結 */
const links = computed(() => {
  const e = props.item, p = placeLink(e), out: Link[] = []
  if (p) out.push({ id: 'link', label: p.label, icon: p.icon, url: webUrl(e.link) })
  if (e.category === 'food' && ai.value) out.push({ id: 'menu', label: '拍菜單', icon: 'fa-solid fa-language', act: () => openAiSnap('menu') })
  if (webUrl(e.ticketLink)) out.push({ id: 'buy', label: '買門票', icon: 'fa-solid fa-ticket', url: webUrl(e.ticketLink) })
  if (webUrl(e.bookingLink)) out.push({ id: 'booking', label: '訂房頁', icon: 'fa-solid fa-calendar-check', url: webUrl(e.bookingLink) })
  if (guideKey(e)) out.push({ id: 'guide', label: '攻略', icon: 'fa-solid fa-book-open', act: () => emit('open-guide') })
  if (e.discounts?.length) out.push({ id: 'discount', label: '優惠', icon: 'fa-solid fa-tags', act: () => emit('open-discount') })
  return out
})
</script>

<style scoped>
.leg { min-width: 0; flex: 1; height: 44px; padding: 0 12px; display: flex; align-items: center; gap: 8px; font-size: 13.5px; color: #6A645A; text-align: left; }
.row { position: relative; border-radius: 16px; overflow: hidden; touch-action: pan-y; }
.under { position: absolute; inset: 0; display: flex; justify-content: space-between; align-items: center; padding: 0 20px; border-radius: 16px; color: #fff; font-weight: 900; }
.under span { display: flex; align-items: center; gap: 8px; opacity: 0; }
.row.is-right .under { background: #2F6B33; }
.row.is-left .under { background: #23567F; }
.row.is-right .under span:first-child, .row.is-left .under span:last-child { opacity: 1; }
.row.is-armed .under span { transform: scale(1.12); }
.card { position: relative; background: #fff; border: 1.5px solid #EAE3D0; border-radius: 16px; transition: transform .22s cubic-bezier(.2, .9, .3, 1); }
.row.is-drag .card { transition: none; }
.is-done .card { background: #F6F2E6; }
.is-next .card { border: 2px solid #E6B422; background: #FFFBEC; }
.top { flex: 1; min-width: 0; min-height: 60px; padding: 7px 12px 7px 10px; display: flex; align-items: center; gap: 11px; text-align: left; -webkit-touch-callout: none; user-select: none; }
.link { flex: 1 0 auto; min-height: 44px; padding: 0 12px; border-radius: 13px; border: 1.5px solid #EAE3D0; background: #fff; font-size: 14px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 7px; white-space: nowrap; }
.act { min-height: 56px; border-radius: 13px; background: #F3ECDA; font-size: 13px; font-weight: 700; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; }
.act svg { font-size: 17px; }
/* 拖曳時整站浮起來，其他站讓位 */
.stop { position: relative; }
.stop.is-lift { z-index: 20; }
.stop.is-lift .row { overflow: visible; }
.stop.is-lift .card { box-shadow: 0 14px 30px rgba(60, 45, 0, .28); transform: scale(1.03); }
</style>
