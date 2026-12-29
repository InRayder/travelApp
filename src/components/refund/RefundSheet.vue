<template>
  <TodaySheet :isOpen="isOpen" title="日本退稅" scope="me" data-test="refund-sheet" @close="emit('close')">
    <p v-if="!people.length" class="text-[15px] leading-relaxed text-[#55504A]">還沒有要退稅的收據。記帳時勾「結帳時辦了免稅，回國要退稅」，就會列在這裡。</p>
    <p v-else class="text-sm text-[#55504A]" data-test="refund-summary">
      <template v-if="total.todo">還有 {{ total.todo }} 張要辦<template v-if="deadline">，{{ short(deadline) }} 前要出境確認</template>。</template>
      <template v-else-if="total.waiting">海關都確認了，等退款。</template>
      <template v-else>都退好了，一共收到 ¥{{ total.got.toLocaleString() }}。</template>
    </p>

    <section v-for="p in people" :key="p.who" class="mt-4" :data-test="`refund-person-${p.who}`">
      <div class="flex items-end gap-3">
        <h3 class="flex-1 min-w-0 text-[17px] font-black truncate">{{ store.nameOf(p.who) }}的護照</h3>
        <span class="text-[13px] text-[#6E695F] tabular-nums">稅約 ¥{{ p.tax.toLocaleString() }}</span>
      </div>
      <ul class="mt-2 rounded-2xl bg-white border border-[#EEE8D8] divide-y divide-[#F0EBDD]">
        <li v-for="r in p.rows" :key="r.exp.id" class="px-3.5 py-3" :data-test="`refund-row-${r.exp.id}`">
          <div class="flex items-baseline gap-2">
            <span class="flex-1 min-w-0 font-bold break-words">{{ r.exp.title }}</span>
            <span class="font-bold tabular-nums">¥{{ r.exp.amount.toLocaleString() }}</span>
          </div>
          <div class="text-[13px] text-[#6E695F] tabular-nums">{{ r.exp.date || '沒寫日期' }}・稅約 ¥{{ r.tax.toLocaleString() }}</div>
          <p v-if="r.short" class="mt-1 text-[13px] text-[#8A4B00]">同一家店同一天沒買滿未稅 5,000 日圓，可能不能退</p>
          <p v-if="r.mark?.used && !r.mark.ok" class="mt-1 text-[13px] text-[#8A4B00]">用掉或吃掉一部分：不要用機台，直接到海關窗口問</p>

          <!-- 還沒辦 -->
          <div v-if="!r.mark?.ok && r.mark?.got == null" class="mt-2 flex flex-wrap gap-2">
            <button type="button" class="h-11 px-4 rounded-xl bg-[#1F5A3A] text-white text-sm font-bold" data-test="refund-ok" @click="mark([r.exp.id], { ok: today() })">海關確認了</button>
            <button type="button" class="h-11 px-3.5 rounded-xl border text-sm font-bold" :class="r.mark?.used ? 'bg-[#FFF1DC] border-[#E9C58E] text-[#8A4B00]' : 'bg-white border-[#E5DFCE] text-[#55504A]'" :aria-pressed="!!r.mark?.used" data-test="refund-used" @click="mark([r.exp.id], { used: !r.mark?.used })">有用掉一部分</button>
          </div>
          <!-- 等退款 -->
          <form v-else-if="r.mark.got == null" class="mt-2" @submit.prevent="receive(r)">
            <div class="text-[13px] font-bold text-[#1F5A3A]">{{ short(r.mark.ok!) }} 海關確認了，等退款</div>
            <div class="mt-1.5 flex gap-2">
              <input v-model.number="got[r.exp.id]" type="number" inputmode="numeric" min="0" class="flex-1 min-w-0 h-11 px-3 rounded-xl border border-[#D8CFBA] bg-white text-base tabular-nums" placeholder="收到多少日圓" :aria-label="`${r.exp.title} 收到多少日圓`" data-test="refund-got" />
              <button type="submit" class="shrink-0 h-11 px-4 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-40" :disabled="!(Number(got[r.exp.id]) > 0)" data-test="refund-receive">收到了</button>
              <button type="button" class="shrink-0 h-11 px-2 text-sm text-[#6E695F] underline" data-test="refund-undo" @click="mark([r.exp.id], { ok: undefined })">復原</button>
            </div>
          </form>
          <div v-else class="mt-1 flex items-center gap-2 text-[13px] font-bold text-[#1F5A3A]">
            <span class="flex-1 tabular-nums">收到 ¥{{ r.mark.got.toLocaleString() }}</span>
            <button type="button" class="h-11 px-2 font-normal text-[#6E695F] underline" data-test="refund-undo" @click="mark([r.exp.id], { got: undefined })">復原</button>
          </div>
        </li>
      </ul>
      <button v-if="easy(p).length > 1" type="button" class="mt-2 min-h-11 text-sm font-bold text-[#1F5A3A]" data-test="refund-all" @click="confirmAll(p)">{{ allText(p) }}</button>
    </section>

    <section class="mt-5 rounded-2xl bg-[#FFF6DC] px-4 py-3.5" data-test="refund-steps">
      <h3 class="font-black">回國那天怎麼辦</h3>
      <ol class="mt-2 flex flex-col gap-2 text-[14px] leading-relaxed text-[#3F3B34]">
        <li v-for="(s, i) in STEPS" :key="i" class="flex gap-2.5"><b class="tabular-nums">{{ i + 1 }}</b><span>{{ s }}</span></li>
      </ol>
      <div class="mt-1 flex flex-wrap gap-x-5">
        <a v-for="l in LINKS" :key="l.url" :href="l.url" target="_blank" rel="noopener" class="min-h-11 inline-flex items-center gap-1.5 text-[13px] font-bold text-[#8A6A06]">{{ l.label }}<font-awesome-icon icon="fa-solid fa-arrow-up-right-from-square" class="text-[11px]" /></a>
      </div>
    </section>
    <p class="mt-3 text-[13px] leading-relaxed text-[#6E695F]">稅額是用含稅價推算的，實拿會因為手續費變少。辦到哪裡只有你自己看得到，收到的錢不會從花費扣掉。</p>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, reactive } from 'vue'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'
import { setMarks } from '../../services/refunds'
import { refundDeadline, type RefundMark, type RefundPerson, type RefundRow } from '../../utils/taxRefund'
import { localIsoDate } from '../../utils/today'
import { TAX_REFUND_URL } from '../../data/countdownTasks'
import TodaySheet from '../today/TodaySheet.vue'
import { useRefunds } from './useRefunds'

defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ close: [] }>()
const store = useTripStore()
const { people, total } = useRefunds()

const STEPS = [
  '收據和買的東西放在一起，先不要放進託運行李。同一張收據少一樣，整張都不能退。',
  '託運前，買的人自己帶護照到出發大廳的退稅機台。成田、羽田、關西、中部、福岡、新千歲、那霸也能用 Visit Japan Web 在手機上辦，要連機場專用的 Wi-Fi。',
  '綠色就辦好了。紅色要帶著東西到海關檢查。',
  '辦好再託運。退款方式看店家，可能是匯款、退到信用卡，或在機場拿現金。',
]
const LINKS = [
  { label: '觀光廳問答（日文）', url: TAX_REFUND_URL },
  { label: '海關說明（日文）', url: 'https://www.customs.go.jp/kaigairyoko/taxrefund/jpn.htm' },
]

/** 還沒辦的收據裡，最早到期的那天 */
const deadline = computed(() => refundDeadline(people.value.flatMap(p => p.rows).filter(r => !r.mark?.ok && r.mark?.got == null && r.iso).map(r => r.iso).sort()[0] || ''))
const short = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`
const today = () => localIsoDate(new Date())

const got = reactive<Record<string, number | undefined>>({})
function mark(ids: string[], change: Partial<Omit<RefundMark, 'at'>>) {
  if (!setMarks(ids, change)) useNotificationStore().add('這台裝置的空間不夠，沒有存起來', 'error')
}
const receive = (r: RefundRow) => { const n = Number(got[r.exp.id]); if (n > 0) mark([r.exp.id], { got: Math.round(n) }) }
/** 用掉一部分的要另外到窗口，不跟著一次標完 */
const easy = (p: RefundPerson) => p.rows.filter(r => !r.mark?.ok && r.mark?.got == null && !r.mark?.used)
const allText = (p: RefundPerson) => `${easy(p).length} 張都確認了`
const confirmAll = (p: RefundPerson) => mark(easy(p).map(r => r.exp.id), { ok: today() })
</script>
