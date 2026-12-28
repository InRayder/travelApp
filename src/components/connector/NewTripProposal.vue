<template>
  <!-- Claude 排好的整趟：一天一天看過、取消不要的，按「建立行程」才會有 -->
  <section class="rounded-[20px] bg-white border border-[#EEE8D8] p-4 md:p-5" :data-test="`new-trip-${proposal.id}`">
    <p class="text-sm font-bold text-[#7A5D00]">新的行程</p>
    <label class="block">
      <span class="sr-only">行程名稱</span>
      <input v-model="title" maxlength="40" class="mt-1 w-full h-12 rounded-xl border border-[#DCD4BF] px-3 text-lg font-black" data-test="new-trip-title">
    </label>
    <p class="mt-2 text-sm text-[#5F5A50]" data-test="new-trip-when">{{ facts }}</p>
    <p class="mt-2 leading-relaxed break-words text-[#4A463F]">{{ proposal.reason }}</p>
    <p class="mt-1 text-xs text-[#6E695F]">{{ APP_NAMES[proposal.app] }} 排的。時間和營業時間出發前再確認一次。</p>

    <details v-for="g in groups" :key="g.key" class="mt-3 border-t border-[#F3EDDD] pt-1" :open="g.open" :data-test="`new-trip-${g.key}`">
      <summary class="min-h-11 flex items-center gap-2 cursor-pointer font-black"><span class="flex-1">{{ g.name }}</span><span class="text-sm font-normal text-[#6E695F]">{{ g.rows.length ? `${g.rows.length} ${g.unit}` : '這天空著' }}</span></summary>
      <ul>
        <li v-for="r in g.rows" :key="r.i">
          <label class="flex items-start gap-3 py-2.5 cursor-pointer">
            <input type="checkbox" :checked="!off[r.i]" class="mt-0.5 w-5 h-5 shrink-0 accent-[#E6B422]" :data-test="`new-pick-${r.i}`" @change="off[r.i] = !($event.target as HTMLInputElement).checked">
            <span class="flex-1 min-w-0" :class="off[r.i] ? 'opacity-50' : ''">
              <span class="block font-bold break-words"><span v-if="r.time" class="mr-2 tabular-nums text-[#7A5D00]">{{ r.time }}</span>{{ r.title }}</span>
              <span v-for="(l, n) in r.lines" :key="n" class="block text-sm leading-relaxed break-words whitespace-pre-line text-[#5F5A50]">{{ l.show ? `${l.show}：` : '' }}{{ l.text }}{{ ' ' }}<a v-if="l.href" :href="l.href" target="_blank" rel="noopener noreferrer" class="inline-block py-2 -my-2 font-bold text-[#23577F] underline underline-offset-2">{{ l.link }}</a></span>
            </span>
          </label>
        </li>
      </ul>
    </details>

    <label v-if="auth.isSignedIn" class="mt-3 flex items-start gap-3 border-t border-[#F3EDDD] pt-3 cursor-pointer">
      <input v-model="sync" type="checkbox" class="mt-0.5 w-5 h-5 shrink-0 accent-[#E6B422]" data-test="new-trip-sync">
      <span class="text-sm"><strong class="block text-base">同步到雲端</strong>{{ sync ? '其他裝置看得到，之後也能請 Claude 繼續改' : '只存在這台裝置，Claude 看不到，不能再幫你改' }}</span>
    </label>
    <div class="mt-3 flex gap-2">
      <button type="button" class="btn border border-[#DCD4BF]" :disabled="busy" data-test="new-trip-drop" @click="drop">不要</button>
      <button type="button" class="btn flex-1 bg-[#E6B422]" :disabled="busy || !picked.length" data-test="new-trip-create" @click="create">{{ busy ? '處理中…' : '建立行程' }}</button>
    </div>
    <p class="mt-2 text-xs text-[#6E695F]">基本的行前清單會一起建好。還想大改，回去跟 Claude 說，它會給你新的連結。</p>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { APP_NAMES } from '../../../shared/connector'
import { takeProposal, type TripProposal } from '../../services/connectorLink'
import { createProposedTrip } from '../../services/proposedTrip'
import { useAuthStore } from '../../stores/auth'
import { useNotificationStore } from '../../stores/notification'
import { formatDayDateStr } from '../../stores/tripCore/dates'
import { dateText } from '../../utils/dayLabel'
import { emptyTrip, viewChange, type NewTrip } from '../../utils/tripProposal'

const props = defineProps<{ proposal: TripProposal; trip: NewTrip }>()
const emit = defineEmits<{ failed: [] }>()
const auth = useAuthStore(), notify = useNotificationStore(), router = useRouter()

const title = ref(props.trip.title), sync = ref(true), busy = ref(false)
/** 取消勾選的（第幾項） */
const off = reactive<Record<number, boolean>>({})
const picked = computed(() => props.proposal.changes.filter((_, i) => !off[i]))

const dayText = (i: number) => dateText(formatDayDateStr(props.trip.startDate, i))
const facts = computed(() => {
  const { days, country, city, people } = props.trip, last = dayText(days - 1)
  return [`${props.trip.startDate.slice(0, 4)} 年 ${dayText(0)}${days > 1 ? ` 到 ${last}` : ''}`, `${days} 天`, [country, city].filter(Boolean).join(' '), people ? `${people} 個人` : ''].filter(Boolean).join('，')
})

interface Row { i: number; time: string; title: string; lines: { show: string; text: string; href?: string; link?: string }[] }
const site = (url: string) => new URL(url).hostname.replace(/^www\./, '')
/** 標題旁邊已經看得到，或一看就懂的欄位不用再寫名稱 */
const PLAIN = new Set(['地點', '怎麼到', '備註', '介紹'])
const rows = computed(() => {
  const empty = emptyTrip(props.trip)
  return props.proposal.changes.map((c, i) => {
    const v = viewChange(empty, c), time = v.lines.find(l => l.label === '時間')?.to || '', map = v.lines.find(l => l.map)?.map
    const lines: Row['lines'] = v.lines.filter(l => !['時間', '圖釘', '類別'].includes(l.label))
      .map(l => ({ show: PLAIN.has(l.label) ? '' : l.label, text: l.to, ...(l.web ? { href: l.web, link: `看來源（${site(l.web)}）` } : {}) }))
    if (map) {
      const at = lines.find(l => l.text && !l.href && !l.show)
      if (at) Object.assign(at, { href: map, link: '看地圖' })
      else lines.unshift({ show: '', text: '', href: map, link: '看地圖' })
    }
    return { v, row: { i, time, title: v.title, lines: c.type === 'list' ? [{ show: '', text: c.list }, ...lines] : lines } as Row }
  })
})
const groups = computed(() => {
  const of = (ok: (v: ReturnType<typeof viewChange>) => boolean) => rows.value.filter(x => ok(x.v)).map(x => x.row)
  const days = Array.from({ length: props.trip.days }, (_, i) => ({
    // 末班車沒有時間欄，排在那天最後
    key: `day-${i}`, name: `第 ${i + 1} 天　${dayText(i)}`, unit: '項', open: true, rows: of(v => !v.about && v.day === i).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')),
  }))
  const more = [
    { key: 'guides', name: '攻略（想去，還沒排進去）', unit: '篇', open: false, rows: of(v => v.about === 'guide') },
    { key: 'lists', name: '清單', unit: '項', open: false, rows: of(v => v.about === 'list') },
  ]
  return [...days, ...more.filter(g => g.rows.length)]
})

const fail = (e: unknown) => { notify.add(e instanceof Error ? e.message : '連不上，請再試一次', 'error', 8000); emit('failed') }
async function create() {
  if (busy.value) return
  busy.value = true
  const changes = picked.value
  try {
    // 先拿掉：兩台裝置同時按，也只會建一趟
    await takeProposal(props.proposal.id)
    const { synced } = await createProposedTrip({ ...props.trip, title: title.value }, changes, sync.value)
    if (sync.value && !synced) notify.add('新行程暫時只存在這台裝置，稍後可在行程清單上傳', 'warning', 8000)
    else notify.add(`已建立「${title.value.trim() || '新的行程'}」`, 'success')
    void router.push('/')
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}
async function drop() {
  if (busy.value) return
  busy.value = true
  try {
    await takeProposal(props.proposal.id)
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.btn { min-height: 48px; padding: 0 20px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-weight: 800; }
.btn:disabled { opacity: .5; }
</style>
