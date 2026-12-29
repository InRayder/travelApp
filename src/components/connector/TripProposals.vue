<template>
  <!-- 聊天 App（Claude）提的行程修改：看過、勾好、按「套用」才會改 -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#2E2C29]" data-test="conn-proposals">
    <div class="max-w-[720px] mx-auto px-5 pt-1 md:pt-[max(24px,env(safe-area-inset-top))] md:px-8 pb-36">
      <h1 class="hidden md:block text-[28px] font-black">AI 提的修改</h1>
      <p class="mt-1 text-[#5F5A50]">看過、按「套用」，才會真的改。</p>

      <div v-if="done" class="mt-4 flex flex-wrap items-center justify-end gap-x-2 rounded-2xl bg-[#E9F0DC] px-4 py-2" role="status" data-test="conn-done">
        <p class="grow basis-64 min-w-0 py-1 text-sm font-bold leading-relaxed">「{{ done.title }}」改好了 {{ done.count }} 項。{{ done.stops ? '前後站的交通可能要重查。' : '' }}</p>
        <button v-if="canUndo" type="button" class="shrink-0 h-11 px-3 font-bold text-[#3E5124]" data-test="conn-undo" @click="undo">復原</button>
        <button type="button" class="shrink-0 h-11 px-3 font-bold text-[#3E5124]" data-test="conn-see" @click="router.push(done.see.path)">{{ done.see.text }}</button>
      </div>

      <div v-if="!auth.user" class="empty" data-test="conn-login">
        <p class="font-bold">{{ auth.ready ? '登入後才看得到' : '讀取中…' }}</p>
        <button v-if="auth.ready && auth.configured" type="button" class="btn bg-[#E6B422] mx-auto mt-3" :disabled="auth.busy" @click="auth.signInWithGoogle()">{{ auth.busy ? '登入中…' : '使用 Google 帳號登入' }}</button>
        <LoginTerms v-if="auth.ready && auth.configured" class="mt-2" />
        <p v-if="auth.error" class="mt-2 text-sm font-bold text-[#A33D2B]" role="alert">{{ auth.error }}</p>
      </div>
      <p v-else-if="error" class="mt-4 rounded-2xl bg-red-50 p-4 text-sm text-[#A33D2B]" role="alert" data-test="conn-error">
        {{ error }}<button type="button" class="ml-2 font-bold underline underline-offset-2" @click="load">再試一次</button>
      </p>
      <p v-else-if="!loaded" class="empty text-[#6E695F]">讀取中…</p>
      <div v-else-if="!list.length" class="empty" data-test="conn-empty">
        <p class="font-bold">{{ done ? '都處理完了' : '現在沒有要看的修改' }}</p>
        <p class="mt-1 text-sm text-[#5F5A50]">在連好的聊天 App 說「幫我把第二天排鬆一點」，它提的修改會出現在這裡，放 14 天。說「幫我排一趟新的」也可以。</p>
        <button type="button" class="mt-2 min-h-11 text-sm font-bold text-[#7A5D00] underline underline-offset-2" @click="store.setSettingsOpen(true, 'services')">連接 Claude</button>
      </div>

      <template v-for="p in error || !auth.user ? [] : list" :key="p.id">
      <NewTripProposal v-if="p.newTrip" :proposal="p" :trip="p.newTrip" class="mt-4" @failed="load" />
      <section v-else class="mt-4 rounded-[20px] bg-white border border-[#EEE8D8] p-4 md:p-5" :data-test="`proposal-${p.id}`">
        <h2 class="text-lg font-black break-words">{{ p.title }}</h2>
        <p class="mt-1 leading-relaxed break-words text-[#4A463F]">{{ p.reason }}</p>
        <p class="mt-1 text-xs text-[#6E695F]">{{ APP_NAMES[p.app] }}，{{ dateText(p.at) }}，共 {{ p.changes.length }} 項</p>

        <template v-if="p.tripId !== store.id">
          <button v-if="hasTrip(p.tripId)" type="button" class="btn mt-3 w-full bg-[#E6B422]" data-test="proposal-open" @click="openTrip(p.tripId)">打開這趟來看</button>
          <p v-else class="mt-3 text-sm text-[#5F5A50]">這台裝置還在下載這趟行程，等一下再看。</p>
        </template>
        <p v-else-if="syncState.firstLoad" class="mt-3 text-sm text-[#5F5A50]">行程下載中…</p>
        <template v-else>
          <ul class="mt-3 divide-y divide-[#F3EDDD] border-y border-[#F3EDDD]">
            <li v-for="(v, i) in viewsOf(p)" :key="i">
              <label class="flex items-start gap-3 py-3" :class="usable(v) && !blocked(p) ? 'cursor-pointer' : ''">
                <input type="checkbox" class="mt-1 w-5 h-5 shrink-0 accent-[#E6B422]" :checked="isPicked(p, i, v)" :disabled="!usable(v) || !!blocked(p)" :data-test="`pick-${i}`" @change="picks[`${p.id}:${i}`] = ($event.target as HTMLInputElement).checked">
                <span class="flex-1 min-w-0" :class="usable(v) ? '' : 'opacity-60'">
                  <span class="block font-bold break-words"><span class="mr-1.5 px-1.5 py-0.5 rounded-md text-xs align-[2px]" :class="TYPE[v.type].style">{{ TYPE[v.type].name }}</span>{{ v.title }}</span>
                  <span class="block text-sm text-[#5F5A50]">{{ v.where || dayText(v.day) }}<template v-if="v.type === 'remove' && !v.about">，會放到備案</template></span>
                  <span v-for="l in v.lines" :key="l.label" class="mt-1 block text-sm leading-relaxed break-words">
                    <span class="text-[#6E695F]">{{ l.label }}</span>
                    <template v-if="v.type === 'update'">{{ ' ' }}<del class="text-[#6E695F] whitespace-pre-line">{{ l.from || '沒有' }}</del> 改成</template>
                    {{ ' ' }}<component :is="l.to.length > 60 ? 'span' : 'strong'" class="whitespace-pre-line" :class="l.to.includes('\n') ? 'block' : ''">{{ l.to || '清掉' }}</component>
                    {{ ' ' }}<a v-if="l.map" :href="l.map" target="_blank" rel="noopener" class="inline-block py-2 -my-2 font-bold text-[#23577F] underline underline-offset-2">看地圖</a>
                    <a v-if="l.web" :href="l.web" target="_blank" rel="noopener noreferrer" class="inline-block py-2 -my-2 font-bold text-[#23577F] underline underline-offset-2">看來源（{{ siteOf(l.web) }}）</a>
                  </span>
                  <span v-if="v.state !== 'ok'" class="mt-1 block text-sm font-bold text-[#A35A00]" :data-test="`state-${i}`">{{ NOTE[v.about || 'stop'][v.state] }}</span>
                </span>
              </label>
            </li>
          </ul>
          <label v-if="askPayer(p) && !blocked(p)" class="mt-3 flex items-center gap-3 text-sm font-bold">{{ picked(p).some(c => isExpense(c) && c.set.payer) ? '其他幾筆誰付的' : '這幾筆誰付的' }}
            <select v-model="payers[p.id]" class="flex-1 min-w-0 h-12 px-3 rounded-[14px] border border-[#DCD4BF] bg-white text-base" data-test="proposal-payer">
              <option value="" disabled>選一位</option>
              <option v-for="t in store.travelerList" :key="t.id" :value="t.id">{{ t.name }}</option>
            </select>
          </label>
          <p v-if="blocked(p)" class="mt-3 text-sm font-bold text-[#A33D2B]" data-test="proposal-blocked">{{ blocked(p) }}</p>
          <div class="mt-3 flex gap-2">
            <button type="button" class="btn border border-[#DCD4BF]" :disabled="!!busy" data-test="proposal-drop" @click="drop(p)">不要</button>
            <button type="button" class="btn flex-1 bg-[#E6B422]" :disabled="!!busy || !!blocked(p) || !picked(p).length || (askPayer(p) && !payers[p.id])" data-test="proposal-apply" @click="apply(p)">{{ busy === p.id ? '處理中…' : `套用 ${picked(p).length} 項` }}</button>
          </div>
          <p class="mt-2 text-xs text-[#6E695F]">沒勾的不會改。套用後，這份修改就會收起來。</p>
        </template>
      </section>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import LoginTerms from '../LoginTerms.vue'
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import NewTripProposal from './NewTripProposal.vue'
import { APP_NAMES } from '../../../shared/connector'
import { connectorState, loadProposals, takeProposal, type TripProposal } from '../../services/connectorLink'
import { syncState } from '../../services/cloudSync'
import { useAuthStore } from '../../stores/auth'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { useConversationStore } from '../../stores/conversations'
import { useTravelerLinks } from '../../composables/useTravelerLinks'
import { expenseOf } from '../../utils/moneyProposal'
import { applyChanges, isExpense, isPhrase, viewChange, type ChangeView, type TripParts } from '../../utils/tripProposal'

const auth = useAuthStore()
const store = useTripStore()
const trips = useTripListStore()
const talk = useConversationStore()
const { myTraveler } = useTravelerLinks()
const notify = useNotificationStore()
const route = useRoute()
const router = useRouter()

const TYPE = {
  add: { name: '加', style: 'bg-[#E3ECD6] text-[#3E5124]' },
  update: { name: '改', style: 'bg-[#DCE9F4] text-[#23577F]' },
  remove: { name: '拿掉', style: 'bg-[#F6E3D6] text-[#8A4B1E]' },
}
const NOTE: Record<'stop' | NonNullable<ChangeView['about']>, Partial<Record<ChangeView['state'], string>>> = {
  stop: { changed: '這站後來有人改過，看一下還要不要', missing: '這站已經不在行程裡了', noDay: '行程沒有這一天了', same: '行程已經是這樣了' },
  guide: { changed: '這篇後來有人改過，看一下還要不要', missing: '這篇攻略已經不在了', same: '攻略裡已經有了' },
  expense: { changed: '那天已經有一筆一樣的金額，看一下是不是同一筆' },
  pass: { changed: '要用這張票搭的交通後來改過，看一下還要不要', same: '票券裡已經有了' },
  phrase: { same: '我的對話裡已經有了' },
  list: { changed: '這項後來有人改過，看一下還要不要', missing: '這項已經不在清單裡了', same: '清單裡已經有了' },
}
const SEE = {
  stop: { path: '/', text: '看行程' },
  guide: { path: '/guides', text: '看攻略' },
  list: { path: '/checklist', text: '看清單' },
  expense: { path: '/accounting', text: '看記帳' },
  phrase: { path: '/conversation', text: '看會話' },
}

const loaded = ref(false)
const error = ref('')
const busy = ref('')
/** 自己勾或取消過的；沒動過的看狀態決定 */
const picks = reactive<Record<string, boolean>>({})
/** 沒寫誰付的那幾筆，每份問一次；認得出自己就先選自己 */
const payers = reactive<Record<string, string>>({})
type Phrases = Pick<typeof talk, 'customPhrases' | 'favoriteIds'>
/** before、spent、phrases：給「復原」用。原本的內容，或這次記的那幾筆帳 */
const done = ref<{ title: string; count: number; after: string; stops: boolean; see: typeof SEE.stop; before: TripParts | null; spent: string[]; phrases: Phrases | null } | null>(null)

/** 從聊天 App 給的連結打開（?p=）：那一份排最前面 */
const wanted = computed(() => typeof route.query.p === 'string' ? route.query.p : '')
const list = computed(() => [...connectorState.proposals].sort((a, b) => Number(b.id === wanted.value) - Number(a.id === wanted.value)))

const message = (e: unknown) => e instanceof Error ? e.message : '連不上，請再試一次'
const dateText = (t: number) => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
const dayText = (day: number) => `第 ${day + 1} 天${store.days[day]?.dateStr ? ` ${store.days[day].dateStr}` : ''}`

const now = computed(() => ({
  days: store.days, attractionGuides: store.attractionGuides, checklists: store.checklists, passes: store.passes, expenses: store.expenses,
  currencies: store.currencies, settings: store.settings, nameOf: store.nameOf, phrases: talk.customPhrases,
}))
/** 不能套用的原因。記帳看記帳權限；會話句是自己的，誰都能放 */
function blocked(p: TripProposal): string {
  const spend = p.changes.some(isExpense), trip = p.changes.some(c => !isExpense(c) && !isPhrase(c))
  if (!spend && !trip) return ''
  if (store.isArchived) return '這趟已經封存，要先解除封存才能套用。'
  if (spend && !store.canEditExpenses) return '你在這趟沒有記帳權限，不能套用。'
  if (spend && store.settlement) return '這趟已經結算，記帳鎖住了。要先到記帳頁「取消結算」。'
  return trip && !store.canEditTrip ? '你在這趟只能檢視，不能套用。' : ''
}
const viewsOf = (p: TripProposal) => p.changes.map(c => viewChange(now.value, c))
const siteOf = (url: string) => new URL(url).hostname.replace(/^www\./, '')
const usable = (v: ChangeView) => v.state === 'ok' || v.state === 'changed'
const isPicked = (p: TripProposal, i: number, v: ChangeView) => usable(v) && (picks[`${p.id}:${i}`] ?? v.state === 'ok')
const picked = (p: TripProposal) => { const views = viewsOf(p); return p.changes.filter((_, i) => isPicked(p, i, views[i])) }

const askPayer = (p: TripProposal) => picked(p).some(c => isExpense(c) && !c.set.payer)
watch(() => [store.id, myTraveler.value, list.value], () => {
  const only = store.travelers.length === 1 ? store.travelers[0] : ''
  for (const p of list.value) if (p.tripId === store.id && !payers[p.id]) payers[p.id] = myTraveler.value || only
}, { immediate: true })

const hasTrip = (id: string) => trips.trips.some(t => t.id === id)
function openTrip(id: string) {
  trips.setActiveTrip(id)
  store.loadData(id)
}

async function load() {
  error.value = ''
  try {
    await loadProposals()
  } catch (e) {
    error.value = message(e)
  } finally {
    loaded.value = true
  }
}
watch(() => auth.user?.uid, uid => { if (uid) void load() }, { immediate: true })

// 連結指到別趟行程時直接切過去；只切一次，之後使用者自己換行程不會被拉回來
let jumped = false
watch(() => connectorState.proposals.find(p => p.id === wanted.value && hasTrip(p.tripId))?.tripId, id => {
  if (!id || jumped) return
  jumped = true
  if (id !== store.id) openTrip(id)
}, { immediate: true })

const content = () => JSON.stringify([store.id, store.days.map(d => [d.events, d.lastTrain]), store.backups, store.attractionGuides, store.checklists, store.passes, store.expenses, talk.customPhrases, talk.favoriteIds])
/** 套用後行程又改過，復原會蓋掉新改的，就不給了 */
const canUndo = computed(() => done.value?.after === content())

async function apply(p: TripProposal) {
  if (busy.value || blocked(p)) return
  busy.value = p.id
  try {
    await takeProposal(p.id)
    // 等伺服器的時候行程可能換了或改了，用當下的再算一次
    if (store.id !== p.tripId) throw new Error('行程換掉了，這份沒有套用。請回聊天 App 再提一次。')
    const why = blocked(p), changes = picked(p), payer = payers[p.id] || ''
    if (why) throw new Error(`${why}這份沒有套用，請回聊天 App 再提一次。`)
    const spend = changes.filter(isExpense), phrases = changes.filter(isPhrase), rest = changes.filter(c => !isExpense(c) && !isPhrase(c))
    const spent = spend.map(c => ({ ...expenseOf(c, { payer, travelers: store.travelers, japan: store.destination.id === 'jp' }), id: crypto.randomUUID() })).filter(e => store.addExpenseRecord(e)).map(e => e.id)
    const said = phrases.length ? JSON.parse(JSON.stringify({ customPhrases: talk.customPhrases, favoriteIds: talk.favoriteIds })) as Phrases : null
    talk.putPhrases(phrases.map(c => c.set))
    const before = rest.length ? store.replaceParts(applyChanges(store, rest)) : null
    const stops = rest.some(c => !['guide', 'list', 'pass', 'fare'].includes(c.type)), first = changes[0]?.type
    const see = SEE[first === 'guide' || first === 'list' || first === 'expense' || first === 'phrase' ? first : 'stop']
    done.value = { before, spent, phrases: said, title: p.title, count: changes.length, stops, see: stops ? SEE.stop : see, after: content() }
  } catch (e) {
    notify.add(message(e), 'error', 8000)
    void load()
  } finally {
    busy.value = ''
  }
}
function undo() {
  const d = done.value
  if (!d || !canUndo.value || (d.before && !store.replaceParts(d.before))) return
  d.spent.forEach(id => store.removeExpenseById(id, -1))
  if (d.phrases) talk.$patch(d.phrases)
  notify.add('已經復原，跟原本一樣', 'success')
  done.value = null
}
async function drop(p: TripProposal) {
  if (busy.value) return
  busy.value = p.id
  try {
    await takeProposal(p.id)
  } catch (e) {
    notify.add(message(e), 'error', 8000)
    void load()
  } finally {
    busy.value = ''
  }
}
</script>

<style scoped>
.empty { margin-top: 16px; padding: 28px 16px; border-radius: 20px; background: #fff; border: 1px solid #EEE8D8; text-align: center; }
.btn { min-height: 48px; padding: 0 20px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-weight: 800; }
.btn:disabled { opacity: .5; }
</style>
