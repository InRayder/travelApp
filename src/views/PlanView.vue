<template>
  <!-- 五步規劃：挑地方就好，分天和時間自動算，最後才讓 AI 補細節。整個畫面都用來排，不放導覽 -->
  <div class="h-full flex flex-col bg-[#FDFCF6] text-[#2E2C29] relative" data-test="plan-view" :data-step="f.screen.value">
    <header class="shrink-0 flex items-center gap-3 px-5 pt-[max(14px,env(safe-area-inset-top))] pb-2.5 md:h-[84px] md:py-0 md:pt-[env(safe-area-inset-top)] md:px-6 md:border-b md:border-[#EEE8D8]">
      <button v-if="f.screen.value !== 'done'" type="button" class="w-11 h-11 shrink-0 rounded-[14px] bg-[#F3ECDA] flex items-center justify-center" :aria-label="f.screen.value === 'start' ? '回行程' : '上一步'" data-test="plan-back" @click="f.back()">
        <font-awesome-icon icon="fa-solid fa-chevron-left" />
      </button>
      <div class="flex-1 min-w-0">
        <div class="text-[13px] text-[#6E695F] truncate">{{ sub }}</div>
        <h1 class="text-[23px] md:text-[25px] leading-tight font-black truncate" data-test="plan-title">{{ title }}</h1>
      </div>
      <nav v-if="wide && inSteps" aria-label="步驟" class="shrink-0 flex gap-1.5" :class="portrait ? 'w-[380px]' : 'w-[480px]'"><StepTabs /></nav>
      <button v-if="inSteps" type="button" class="w-11 h-11 shrink-0 rounded-[14px] flex items-center justify-center text-[#5F5A50]" aria-label="先離開，排到一半的會留著" title="先離開，排到一半的會留著" data-test="plan-leave" @click="leave">
        <font-awesome-icon icon="fa-solid fa-xmark" class="text-lg" />
      </button>
    </header>
    <nav v-if="!wide && inSteps" aria-label="步驟" class="shrink-0 flex gap-1 px-5 pb-1"><StepTabs /></nav>

    <main ref="mainEl" class="flex-1 min-h-0 px-5 pt-1.5 md:p-6 overflow-y-auto" :class="[inSteps ? 'pb-6' : 'pb-[max(24px,env(safe-area-inset-bottom))]', fixedHeight ? 'md:overflow-hidden' : '']">
      <PlanStart v-if="f.screen.value === 'start'" @ai="wizardOpen = true" @blank="openBlank" />
      <PlanDates v-else-if="f.screen.value === 'dates'" />
      <PlanPick v-else-if="f.screen.value === 'pick'" />
      <PlanDays v-else-if="f.screen.value === 'days'" />
      <PlanTimes v-else-if="f.screen.value === 'times'" />
      <PlanCheck v-else-if="f.screen.value === 'check'" v-model:sync="sync" />
      <PlanListPaste v-else-if="f.screen.value === 'list'" />
      <PlanImport v-else-if="f.screen.value === 'import'" />
      <PlanSearch v-else-if="f.screen.value === 'search'" />
      <PlanDone v-else :summary="doneText" />
    </main>

    <Transition name="toast">
      <div v-if="f.toast.value" role="status" data-test="plan-toast" class="absolute z-30 left-3 right-3 md:left-1/2 md:right-auto md:w-[460px] md:-translate-x-1/2 min-h-[52px] pl-4 pr-1.5 py-1 rounded-2xl bg-[#2E2C29] text-white text-sm flex items-center shadow-lg"
        :class="inSteps ? 'bottom-[calc(104px+env(safe-area-inset-bottom))]' : 'bottom-[calc(20px+env(safe-area-inset-bottom))]'">
        <span class="flex-1 py-2">{{ f.toast.value.text }}</span>
        <button v-if="f.toast.value.undo" type="button" class="h-11 px-3 font-bold text-[#F3C94B]" data-test="plan-undo" @click="f.undo()">復原</button>
        <button v-else type="button" class="w-11 h-11" aria-label="關閉" @click="f.closeToast()"><font-awesome-icon icon="fa-solid fa-xmark" /></button>
      </div>
    </Transition>

    <footer v-if="inSteps" class="shrink-0 border-t border-[#EEE8D8] bg-[#FDFCF6] px-5 pt-2.5 pb-[max(14px,env(safe-area-inset-bottom))] md:px-6 md:h-[84px] md:py-0 md:flex md:items-center md:gap-5">
      <p class="text-[13px] md:text-[15px] font-semibold text-center md:text-left md:flex-1 pb-2 md:pb-0" :class="foot.warn ? 'text-[#9A2C31]' : 'text-[#5F5A50]'" data-test="plan-foot">{{ foot.text }}</p>
      <button type="button" :class="BTN_MAIN" class="md:!w-[260px] shrink-0" :disabled="!canNext" data-test="plan-next" @click="next">{{ nextText }}</button>
    </footer>

    <TripWizardModal :isOpen="wizardOpen" @close="wizardOpen = false" @created="router.push('/')" />
    <InputModal :isOpen="blankOpen" title="空白行程" placeholder="輸入行程名稱" confirm-text="建立" @close="blankOpen = false" @confirm="createBlank">
      <label v-if="auth.isSignedIn" class="flex items-start gap-3 text-left mb-6 px-4 py-3 rounded-xl border cursor-pointer transition-colors" :class="sync ? 'border-[#E6B422] bg-[#F3E7CA]/40' : 'border-gray-200 bg-gray-50'">
        <input v-model="sync" type="checkbox" class="mt-0.5 w-4 h-4 accent-[#E6B422]" data-test="sync-new-trip" />
        <span class="text-sm">
          <span class="block font-bold text-gray-800">同步到雲端</span>
          <span class="block text-xs text-gray-500 mt-0.5">{{ sync ? '登入同一帳號的其他裝置也看得到' : '只存在這台裝置，之後可以在清單上傳' }}</span>
        </span>
      </label>
    </InputModal>
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import InputModal from '../components/InputModal.vue'
import TripWizardModal from '../components/TripWizardModal.vue'
import PlanStart from '../components/plan/PlanStart.vue'
import PlanDates from '../components/plan/PlanDates.vue'
import PlanPick from '../components/plan/PlanPick.vue'
import PlanDays from '../components/plan/PlanDays.vue'
import PlanTimes from '../components/plan/PlanTimes.vue'
import PlanCheck from '../components/plan/PlanCheck.vue'
import PlanDone from '../components/plan/PlanDone.vue'
import PlanListPaste from '../components/plan/PlanListPaste.vue'
import PlanImport from '../components/plan/PlanImport.vue'
import PlanSearch from '../components/plan/PlanSearch.vue'
import { BTN_MAIN, createPlanFlow, providePlanFlow, STEPS } from '../components/plan/planFlow'
import { useAiAvailable } from '../composables/useAiAvailable'
import { withWait } from '../composables/useWait'
import { buildTemplate, CATEGORY_IDS, CATEGORY_ORDER, detectCtx } from '../data/checklistTemplates'
import { uploadLocalTrip } from '../services/cloudSync'
import { savePending } from '../services/orders'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { placeOrders } from '../utils/planOrders'
import { buildTrip } from '../utils/planTrip'

const f = createPlanFlow()
providePlanFlow(f)
const { d, plan } = f
const router = useRouter()
const store = useTripStore(), tripList = useTripListStore(), auth = useAuthStore(), notify = useNotificationStore()

const aiAvailable = useAiAvailable()
const wide = computed(() => !f.layout.isPhone.value)
const portrait = computed(() => f.layout.mode.value === 'tablet-portrait')
const inSteps = computed(() => f.stepIndex.value >= 0)
/** 這幾步寬螢幕剛好一個畫面，各欄自己捲 */
const fixedHeight = computed(() => ['pick', 'days', 'times'].includes(f.screen.value))
const step = computed(() => STEPS[f.stepIndex.value])
const title = computed(() => step.value ? (step.value.id === 'check' && !f.ready.value ? '最後檢查' : step.value.title)
  : { start: '想怎麼開始', list: '我已經有清單了', import: '匯入 Google 地圖清單', search: { stop: '搜尋地點', hotel: '住在哪裡', city: '去哪裡', list: '找出這一站的位置' }[f.searchFor.value.kind], done: '行程建好了' }[f.screen.value as 'start' | 'list' | 'import' | 'search' | 'done'])
const sub = computed(() => f.screen.value === 'start' || f.screen.value === 'list' || (f.screen.value === 'import' && !f.importFromPick.value) ? '新的行程' : `${f.cityName.value} ${d.days} 天`)

const mainEl = ref<HTMLElement | null>(null)
watch(f.screen, () => { void nextTick(() => { if (mainEl.value) mainEl.value.scrollTop = 0 }) })

/** 五個步驟，隨時可以點 */
const StepTabs = defineComponent(() => () => STEPS.map((s, i) => h('button', {
  key: s.id, type: 'button', class: 'flex-1 h-11 text-[13px] md:text-sm', 'aria-label': `第 ${i + 1} 步，${s.name}`,
  'aria-current': s.id === f.screen.value ? 'step' : undefined, 'data-test': `plan-step-${s.id}`, onClick: () => { if (s.id !== f.screen.value) void f.go(s.id) },
}, [
  h('span', { class: `block h-1.5 rounded-full mb-1 ${i <= f.stepIndex.value ? 'bg-[#E6B422]' : 'bg-[#EDE6D3]'}` }),
  h('span', { class: s.id === f.screen.value ? 'font-bold' : 'text-[#5F5A50]' }, s.name),
])))

const foot = computed<{ text: string; warn?: boolean }>(() => {
  const p = plan.value
  switch (f.screen.value) {
    case 'dates': return d.cityId === 'other' && !d.other.name.trim() ? { text: '先填去哪個城市' } : { text: '之後改日期，排好的站會留著' }
    case 'pick': return { text: p.P.length ? aiAvailable.value ? '只挑必去的也可以，下一步能請 AI 補' : '挑多了也沒關係，放不下的會先進備案' : '先挑 1 個就能往下' }
    case 'days': return p.loose.length ? { text: `${p.loose.length} 站還沒有位置，選一天就能放進去`, warn: true }
      : { text: p.out.length ? `${p.out.length} 站在備案，其他 ${f.placed.value.length} 站都分好了` : `全部 ${f.placed.value.length} 站都分好了` }
    case 'times': return p.bad ? { text: `還有 ${p.bad} 站要處理，也可以先往下`, warn: true } : { text: '每一天都沒問題' }
    default: return { text: '建好之後，隨時可以在行程裡改' }
  }
})
const nextText = computed(() => ['挑想去的地方', '幫我分到每一天', '看每天的時間', '最後檢查', '建立行程'][f.stepIndex.value])
const canNext = computed(() => (d.cityId !== 'other' || !!d.other.name.trim()) && (f.stepIndex.value === 0 || plan.value.P.length > 0))
const next = () => {
  if (f.stepIndex.value < STEPS.length - 1) return f.go(STEPS[f.stepIndex.value + 1].id)
  void create()
}
const leave = () => {
  f.saveNow()
  notify.add('排到一半的存在這台裝置，下次按「新增行程」可以接著排', 'info')
  void router.push('/')
}

// ---- 建立行程 ----
const sync = ref(true), blankOpen = ref(false), wizardOpen = ref(false), doneText = ref('')
const upload = async (id: string) => {
  if (!auth.isSignedIn || !sync.value) return
  try {
    await withWait('正在建立行程', () => uploadLocalTrip(id), '同步到雲端，好了就能用')
  } catch (e) {
    console.error(e)
    notify.add('新行程暫時只存在這台裝置，稍後可在行程清單上傳', 'warning')
  }
}
const openBlank = () => { sync.value = true; blankOpen.value = true }
async function createBlank(name: string) {
  const id = tripList.createTrip(name)
  store.initBlankTrip(id, name)
  await upload(id)
  void router.push('/')
}

let creating = false
async function create() {
  if (creating) return
  creating = true
  try {
    const p = f.preset.value, name = `${f.cityName.value} ${d.days} 天`
    const built = buildTrip(plan.value, {
      startDate: d.startDate, arr: d.arr, dep: d.dep, city: f.cityName.value, hotel: { ...d.hotel, name: d.hotel.name.trim() },
      currency: p?.currency, japan: f.country.value === 'jp', notes: d.notes,
    })
    doneText.value = `${d.days} 天、${f.placed.value.length} 站都放好了${built.backups.length ? `，${built.backups.length} 站在備案。` : '。'}`
    const { days, backups, left } = placeOrders({ days: built.days.map(events => ({ dateStr: '', events })), backups: built.backups, startDate: d.startDate }, d.orders)
    const id = tripList.createTrip(name)
    store.initBlankTrip(id, name)
    store.applyPlannedTrip({
      startDate: d.startDate, days: days.map(x => x.events), guides: {},
      destination: p ? { id: p.id, country: p.country, city: f.cityName.value, language: p.language, languageName: p.languageName }
        : { id: 'custom', country: '', city: f.cityName.value, language: 'en-US', languageName: '英語' },
    })
    backups.forEach(b => store.addBackup(b))
    const items = buildTemplate(detectCtx({ dest: store.settings.destination?.id || 'custom', startDate: store.startDate, days: store.days, people: store.travelers.length }))
    store.addChecklistTemplate(CATEGORY_ORDER.map(c => ({ id: CATEGORY_IDS[c], name: c, items: items.filter(i => i.category === c).map(i => i.text) })))
    await upload(id)
    if (left.length) {
      savePending(store.id, left)
      notify.add(`${left.length} 筆訂單的日期不在行程裡，先留著。到「預訂」→「匯入訂單」可以改`, 'warning')
    }
    // 先換頁再清草稿，免得中間閃一下開始頁
    await f.go('done', true)
    f.clear()
  } finally {
    creating = false
  }
}
</script>

<style scoped>
.toast-enter-active, .toast-leave-active { transition: opacity .2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; }
</style>
