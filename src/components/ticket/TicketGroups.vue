<template>
  <!-- 預訂總表裡：這趟放了票券的站 -->
  <section v-if="groups.length || lost.length" data-test="ticket-groups">
    <h4 class="mt-1 mb-1.5 text-sm font-black">票券截圖 <span class="font-normal text-xs text-[#6E695F]">只在這台裝置</span></h4>
    <ul class="flex flex-col gap-2">
      <li v-for="g in groups" :key="g.event.id">
        <button type="button" class="w-full rounded-xl bg-white border border-[#EDE6D3] p-2 pr-3 flex items-center gap-3 text-left" :data-test="`ticket-group-${g.event.id}`" @click="openTickets(g.event)">
          <img :src="g.list[0].thumb" alt="" class="w-11 h-11 rounded-lg object-cover border border-[#EDE6D3]" />
          <span class="flex-1 min-w-0">
            <span class="block text-[11px] text-[#8A8478]">{{ g.when }}</span>
            <span class="block text-sm font-bold truncate">{{ g.event.title }}</span>
          </span>
          <span class="shrink-0 text-xs font-bold text-[#8A6A06]">{{ ticketLabel(g.event) }}</span>
        </button>
      </li>
      <li v-for="t in lost" :key="t.id" class="rounded-xl bg-[#FFF6DC] border border-[#E9DDB4] p-2 pr-3 flex items-center gap-3" data-test="ticket-lost">
        <button type="button" class="shrink-0" :aria-label="`看 ${t.title} 的票券`" @click="openTickets({ id: t.event, title: t.title })"><img :src="t.thumb" alt="" class="w-11 h-11 rounded-lg object-cover border border-[#EDE6D3]" /></button>
        <span class="flex-1 min-w-0">
          <span class="block text-[11px] text-[#8A6A06]">這一站已經不在行程裡</span>
          <span class="block text-sm font-bold truncate">{{ t.title }}</span>
        </span>
        <select class="shrink-0 h-11 w-28 px-2 rounded-lg border border-[#E5DFCE] bg-white text-xs" :aria-label="`${t.title} 的票券放到哪一站`" @change="hang(t.id, $event)">
          <option value="">放到哪一站</option>
          <option v-for="s in stops" :key="s.event.id" :value="s.event.id">{{ s.when }} {{ s.event.title }}</option>
        </select>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'
import { hangTicket, tickets, ticketsOf } from '../../services/tickets'
import { openTickets, ticketLabel } from '../../composables/useTickets'

const store = useTripStore()
const stops = computed(() => [
  ...store.days.flatMap((d, i) => (d.events || []).map(event => ({ event, when: `Day ${i + 1}` }))),
  ...store.backups.map(event => ({ event, when: '備案' })),
].filter(s => s.event.id))
const groups = computed(() => stops.value.map(s => ({ ...s, list: ticketsOf(s.event.id) })).filter(g => g.list.length))
const lost = computed(() => { const ids = new Set(stops.value.map(s => s.event.id)); return tickets.list.filter(t => !ids.has(t.event)) })

async function hang(id: string, e: Event) {
  const to = stops.value.find(s => s.event.id === (e.target as HTMLSelectElement).value)
  if (!to) return
  try { await hangTicket(id, { id: to.event.id!, title: to.event.title }) }
  catch (err) { console.warn('[tickets] 沒有換站', err); useNotificationStore().add('沒有放過去，再試一次', 'warning') }
}
</script>
