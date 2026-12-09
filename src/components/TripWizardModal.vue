<template>
  <!-- AI 開新行程精靈：問 4 題 → 每日草稿＋攻略卡 → 逐天採用／換一個 -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="trip-wizard">
      <div class="absolute inset-0 bg-black/40" @click="requestClose"></div>
      <div class="relative w-full sm:max-w-xl max-h-[94dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <button v-if="step > 0 && step < 4" type="button" class="w-9 h-9 -ml-2 rounded-full text-gray-500" aria-label="上一步" @click="step--">
            <font-awesome-icon icon="fa-solid fa-chevron-left" />
          </button>
          <span v-else class="w-9 h-9 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" /></span>
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">AI 幫我排行程</h3>
            <p class="text-xs text-[#8A8478]">{{ step < 4 ? `第 ${step + 1} / 4 題` : (outline ? outline.summary : '排行程中…') }}</p>
          </div>
          <button type="button" class="w-9 h-9 rounded-full text-gray-400 hover:text-gray-600" aria-label="關閉" @click="requestClose"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>
        <div v-if="step < 4" class="px-5 shrink-0">
          <div class="h-1.5 rounded-full bg-[#F1ECDD] overflow-hidden"><div class="h-full bg-[#E6B422] transition-all" :style="{ width: `${(step + 1) * 25}%` }"></div></div>
        </div>

        <div class="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4 [&>*]:shrink-0">
          <div v-if="!aiAvailable" class="rounded-xl bg-[#FFF6DB] text-[#7A5B00] text-sm px-4 py-3 flex flex-col gap-2" data-test="wizard-no-ai">
            <span>要先開通 AI 才能用：在「設定 → AI 助手」輸入邀請碼，或填自己的 Gemini API Key。</span>
            <button type="button" class="self-start font-bold underline" @click="openAiSettings">前往設定</button>
          </div>

          <!-- 1. 去哪、什麼時候 -->
          <template v-if="step === 0">
            <h4 class="text-xl font-black">去哪裡玩？</h4>
            <div class="flex flex-wrap gap-2">
              <button v-for="p in DESTINATION_PRESETS" :key="p.id" type="button"
                class="px-3 h-9 rounded-full text-sm font-bold border"
                :class="form.destId === p.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
                :data-test="`wizard-dest-${p.id}`"
                @click="form.destId = p.id">{{ p.country }}</button>
              <button type="button" class="px-3 h-9 rounded-full text-sm font-bold border"
                :class="form.destId === 'custom' ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
                @click="form.destId = 'custom'">其他</button>
            </div>
            <input v-if="form.destId === 'custom'" v-model="form.country" type="text" placeholder="國家，例如 土耳其"
              class="h-11 px-3 rounded-xl border border-[#EDE6D3] bg-white" />
            <label class="flex flex-col gap-1">
              <span class="text-sm font-bold">城市或區域</span>
              <input v-model="form.city" type="text" placeholder="例如 九州（福岡、由布院）" data-test="wizard-city"
                class="h-11 px-3 rounded-xl border border-[#EDE6D3] bg-white" />
            </label>
            <div class="grid grid-cols-2 gap-3">
              <label class="flex flex-col gap-1">
                <span class="text-sm font-bold">出發日</span>
                <input v-model="form.startDate" type="date" data-test="wizard-start" class="h-11 px-3 rounded-xl border border-[#EDE6D3] bg-white" />
              </label>
              <div class="flex flex-col gap-1">
                <span class="text-sm font-bold">幾天</span>
                <div class="h-11 flex items-center rounded-xl border border-[#EDE6D3] bg-white">
                  <button type="button" class="w-11 h-full text-lg" aria-label="少一天" @click="form.days = Math.max(1, form.days - 1)">−</button>
                  <span class="flex-1 text-center font-bold tabular-nums" data-test="wizard-days">{{ form.days }} 天</span>
                  <button type="button" class="w-11 h-full text-lg" aria-label="多一天" @click="form.days = Math.min(MAX_DAYS, form.days + 1)">+</button>
                </div>
              </div>
            </div>
          </template>

          <!-- 2. 跟誰 -->
          <template v-else-if="step === 1">
            <h4 class="text-xl font-black">跟誰去？</h4>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button v-for="c in COMPANIONS" :key="c.id" type="button"
                class="h-20 rounded-2xl border flex flex-col items-center justify-center gap-1.5 font-bold"
                :class="form.companion === c.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
                :data-test="`wizard-companion-${c.id}`"
                @click="pickCompanion(c.id)">
                <font-awesome-icon :icon="c.icon" class="text-lg" :class="form.companion === c.id ? 'text-[#F3D06B]' : 'text-[#C99A12]'" />{{ c.label }}
              </button>
            </div>
            <div v-if="form.companion !== 'solo'" class="flex items-center justify-between rounded-xl bg-white border border-[#EDE6D3] px-4 h-12">
              <span class="text-sm font-bold">一共幾個人（含自己）</span>
              <div class="flex items-center gap-1">
                <button type="button" class="w-9 h-9 text-lg" aria-label="少一人" @click="form.people = Math.max(2, form.people - 1)">−</button>
                <span class="w-8 text-center font-bold tabular-nums">{{ form.people }}</span>
                <button type="button" class="w-9 h-9 text-lg" aria-label="多一人" @click="form.people = Math.min(10, form.people + 1)">+</button>
              </div>
            </div>
          </template>

          <!-- 3. 喜歡什麼 -->
          <template v-else-if="step === 2">
            <h4 class="text-xl font-black">喜歡什麼？</h4>
            <p class="text-sm text-[#6E695F] -mt-2">可以複選</p>
            <div class="flex flex-wrap gap-2">
              <button v-for="t in INTERESTS" :key="t" type="button" class="px-3 h-9 rounded-full text-sm font-bold border"
                :class="form.interests.includes(t) ? 'bg-[#E6B422] text-[#2E2C29] border-[#E6B422]' : 'bg-white border-[#EDE6D3]'"
                @click="toggleInterest(t)">{{ t }}</button>
            </div>
            <label class="flex flex-col gap-1">
              <span class="text-sm font-bold">還有什麼要注意？（選填）</span>
              <textarea v-model="form.note" rows="3" placeholder="例如：住博多站附近、第 3 天要自駕、不吃生食、一定要去太宰府"
                class="px-3 py-2 rounded-xl border border-[#EDE6D3] bg-white text-sm" data-test="wizard-note"></textarea>
            </label>
          </template>

          <!-- 4. 步調 -->
          <template v-else-if="step === 3">
            <h4 class="text-xl font-black">想要什麼步調？</h4>
            <button v-for="p in PACES" :key="p.id" type="button" class="rounded-2xl border px-4 py-3 text-left flex items-center gap-3"
              :class="form.pace === p.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
              :data-test="`wizard-pace-${p.id}`"
              @click="form.pace = p.id">
              <span class="flex-1"><span class="block font-bold">{{ p.label }}</span><span class="block text-xs opacity-70">{{ p.desc }}</span></span>
              <font-awesome-icon v-if="form.pace === p.id" icon="fa-solid fa-check" class="text-[#F3D06B]" />
            </button>
            <p class="text-xs text-[#8A8478]">會用掉 {{ form.days + 1 }} 次 AI（先排大綱，再一天一天排）。</p>
          </template>

          <!-- 5. 結果 -->
          <template v-else>
            <div v-if="outlineError" class="rounded-xl bg-red-50 text-red-600 text-sm px-4 py-3 flex flex-col gap-2" data-test="wizard-error">
              <span>{{ outlineError }}</span>
              <button type="button" class="self-start font-bold underline" @click="start">再試一次</button>
            </div>
            <div v-else-if="!outline" class="py-10 flex flex-col items-center gap-3 text-[#6E695F]" data-test="wizard-loading">
              <font-awesome-icon icon="fa-solid fa-spinner" spin class="text-2xl text-[#C99A12]" />
              <span class="text-sm font-bold">正在規劃路線…</span>
            </div>
            <template v-else>
              <div class="flex items-center gap-2">
                <span class="text-sm text-[#6E695F] flex-1">每天看一下，喜歡就按「採用」，不喜歡按「換一個」。沒採用的那天會留空白。</span>
                <button type="button" class="text-xs font-bold text-[#C99A12] shrink-0" :disabled="!readyCount" data-test="wizard-adopt-all" @click="adoptAll">全部採用</button>
              </div>
              <section v-for="(d, i) in dayStates" :key="i" class="rounded-2xl bg-white border overflow-hidden"
                :class="d.adopted ? 'border-[#8FA177]' : 'border-[#EDE6D3]'" :data-test="`wizard-day-${i}`">
                <div class="px-4 pt-3 pb-2 flex items-start gap-2">
                  <div class="flex-1 min-w-0">
                    <div class="text-xs text-[#8A8478]">Day {{ i + 1 }} · {{ dayLabel(i) }}<span v-if="outline.days[i]?.area"> · {{ outline.days[i].area }}</span></div>
                    <div class="font-black">{{ outline.days[i]?.theme }}</div>
                  </div>
                  <span v-if="d.adopted" class="text-xs font-bold text-[#4F6234] bg-[#8FA177]/20 rounded-full px-2 py-1 shrink-0"><font-awesome-icon icon="fa-solid fa-check" /> 已採用</span>
                </div>
                <div v-if="d.status === 'loading'" class="px-4 pb-4 text-sm text-[#8A8478] flex items-center gap-2"><font-awesome-icon icon="fa-solid fa-spinner" spin />排這一天中…</div>
                <div v-else-if="d.status === 'error'" class="px-4 pb-3 text-sm text-red-600">{{ d.error }}</div>
                <ol v-else-if="d.status === 'ready'" class="px-4 pb-2">
                  <li v-for="e in d.events" :key="e.id" class="py-1.5 flex gap-3 text-sm border-t border-[#F4F0E4] first:border-0">
                    <span class="w-11 shrink-0 tabular-nums text-[#8A8478]">{{ e.time }}</span>
                    <span class="flex-1 min-w-0">
                      <span class="font-bold">{{ e.title }}</span>
                      <font-awesome-icon v-if="e.lat && e.lng" icon="fa-solid fa-location-dot" class="ml-1 text-[10px] text-[#8FA177]" title="有 GPS 座標" />
                      <span v-if="e.notes" class="block text-xs text-[#8A8478] line-clamp-2">{{ e.notes }}</span>
                    </span>
                  </li>
                </ol>
                <div class="px-3 pb-3 flex gap-2">
                  <button type="button" class="flex-1 h-10 rounded-xl text-sm font-bold border border-[#EDE6D3] disabled:opacity-40"
                    :disabled="d.status === 'loading'" :data-test="`wizard-reroll-${i}`" @click="reroll(i)">
                    <font-awesome-icon icon="fa-solid fa-rotate" class="mr-1" />{{ d.status === 'error' ? '再試一次' : '換一個' }}
                  </button>
                  <button type="button" class="flex-1 h-10 rounded-xl text-sm font-bold disabled:opacity-40"
                    :class="d.adopted ? 'bg-[#F1ECDD] text-[#55504A]' : 'bg-[#2E2C29] text-white'"
                    :disabled="d.status !== 'ready'" :data-test="`wizard-adopt-${i}`" @click="d.adopted = !d.adopted">
                    {{ d.adopted ? '取消採用' : '採用' }}
                  </button>
                </div>
              </section>

              <section v-if="outline.guides.length" class="flex flex-col gap-2">
                <h5 class="font-black">攻略卡 <span class="text-xs font-normal text-[#8A8478]">勾選的會加到「攻略」的想去清單</span></h5>
                <label v-for="(g, gi) in outline.guides" :key="gi" class="rounded-2xl bg-white border border-[#EDE6D3] px-4 py-3 flex gap-3 cursor-pointer">
                  <input v-model="guidePicked[gi]" type="checkbox" class="mt-1 w-4 h-4 accent-[#E6B422]" />
                  <span class="flex-1 min-w-0">
                    <span class="font-bold"><font-awesome-icon :icon="g.icon" class="text-[#C99A12] mr-1.5" />{{ g.title }}</span>
                    <span class="block text-xs text-[#8A8478]">{{ g.location }}</span>
                    <span class="block text-sm text-[#55504A] mt-1">{{ g.desc }}</span>
                  </span>
                </label>
              </section>
            </template>
          </template>
        </div>

        <footer class="px-5 py-3 border-t border-[#EDE6D3] shrink-0 flex flex-col gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <template v-if="step < 3">
            <button type="button" class="h-12 rounded-xl bg-[#2E2C29] text-white font-bold disabled:opacity-40" :disabled="!stepValid" data-test="wizard-next" @click="step++">下一步</button>
          </template>
          <template v-else-if="step === 3">
            <button type="button" class="h-12 rounded-xl bg-[#2E2C29] text-white font-bold disabled:opacity-40" :disabled="!aiAvailable" data-test="wizard-start-plan" @click="start">
              <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="mr-2 text-[#F3D06B]" />開始排行程
            </button>
          </template>
          <template v-else-if="outline">
            <input v-model="title" type="text" placeholder="行程名稱" class="h-11 px-3 rounded-xl border border-[#EDE6D3] bg-white" data-test="wizard-title" />
            <label v-if="authStore.isSignedIn" class="flex items-center gap-2 text-sm">
              <input v-model="sync" type="checkbox" class="w-4 h-4 accent-[#E6B422]" />同步到雲端（可以邀請旅伴）
            </label>
            <p v-if="unadoptedDays.length" class="text-xs text-[#B4533A]" data-test="wizard-unadopted-hint">
              <font-awesome-icon icon="fa-solid fa-triangle-exclamation" class="mr-1" />{{ adoptedCount ? `${unadoptedLabel} 還沒採用，建立後會是空白的一天` : '還沒有採用任何一天' }}
            </p>
            <button type="button" class="h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black disabled:opacity-40" :disabled="creating || !title.trim()" data-test="wizard-create" @click="requestCreate">
              建立行程（採用 {{ adoptedCount }} / {{ dayStates.length }} 天）
            </button>
          </template>
        </footer>
      </div>
    </div>
  </transition>
  <ConfirmModal :isOpen="createConfirm" :title="adoptedCount ? '有幾天還沒採用' : '一天都還沒採用'" :message="createConfirmMessage" confirm-text="照樣建立"
    @close="createConfirm = false" @confirm="create" />
  <ConfirmModal :isOpen="closeConfirm" title="關閉 AI 排行程" message="排好的草稿不會留下來，確定要關閉嗎？" confirm-text="關閉" type="danger"
    @close="closeConfirm = false" @confirm="forceClose" />
</template>

<script setup lang="ts">
import { computed, reactive, ref, toRef, watch } from 'vue'
import ConfirmModal from './ConfirmModal.vue'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useAiAvailable } from '../composables/useAiAvailable'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { DESTINATION_PRESETS, findPreset } from '../data/destinations'
import { uploadLocalTrip } from '../services/cloudSync'
import { toAiError } from '../services/geminiClient'
import {
  COMPANIONS, INTERESTS, PACES, planDay, planOutline, toGuide,
  type Companion, type Pace, type PlannerAnswers, type TripOutline,
} from '../services/tripPlanner'
import type { Event, Guide } from '../stores/types'

const props = defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'created', id: string): void }>()

const MAX_DAYS = 14
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()
const tripList = useTripListStore()
const authStore = useAuthStore()
const notify = useNotificationStore()
const aiAvailable = useAiAvailable()

const nextWeek = () => {
  const d = new Date()
  d.setDate(d.getDate() + 30)
  return d.toISOString().slice(0, 10)
}

const step = ref(0)
const form = reactive({
  destId: 'jp',
  country: '',
  city: '',
  startDate: nextWeek(),
  days: 5,
  companion: 'friends' as Companion,
  people: 3,
  interests: [] as string[],
  note: '',
  pace: 'normal' as Pace,
})

type DayState = { status: 'loading' | 'ready' | 'error'; events: Event[]; adopted: boolean; error: string; tried: string[] }
const outline = ref<TripOutline | null>(null)
const outlineError = ref('')
const dayStates = ref<DayState[]>([])
const guidePicked = ref<boolean[]>([])
const title = ref('')
const sync = ref(true)
const creating = ref(false)
let controller: AbortController | null = null

watch(() => props.isOpen, open => {
  if (!open) return
  step.value = 0
  outline.value = null
  outlineError.value = ''
  dayStates.value = []
  sync.value = true
})

const stepValid = computed(() => {
  if (step.value === 0) return (form.destId !== 'custom' || !!form.country.trim()) && !!form.startDate && form.days >= 1
  return true
})

const pickCompanion = (id: Companion) => {
  form.companion = id
  if (id === 'solo') form.people = 1
  else if (id === 'couple') form.people = 2
  else if (form.people < 3) form.people = 3
}

const toggleInterest = (t: string) => {
  const i = form.interests.indexOf(t)
  if (i >= 0) form.interests.splice(i, 1)
  else form.interests.push(t)
}

const preset = computed(() => findPreset(form.destId))
const answers = computed<PlannerAnswers>(() => {
  const country = preset.value?.country || form.country.trim()
  const countryEn = preset.value?.countryEn || form.country.trim()
  const city = form.city.trim()
  return {
    place: city ? `${city}, ${country}（${countryEn}）` : `${country}（${countryEn}）`,
    startDate: form.startDate,
    days: form.days,
    companion: form.companion,
    travelerCount: form.companion === 'solo' ? 1 : form.people,
    pace: form.pace,
    interests: [...form.interests],
    note: form.note,
    currency: preset.value?.currency || 'USD',
  }
})

const dayLabel = (i: number) => {
  const d = new Date(form.startDate + 'T00:00:00')
  d.setDate(d.getDate() + i)
  return `${d.getMonth() + 1}/${d.getDate()}（${'日一二三四五六'[d.getDay()]}）`
}

const aiConfig = () => store.settings.aiSettings || null

async function loadDay(i: number, avoid?: string[]) {
  const state = dayStates.value[i]
  if (!outline.value || !state) return
  state.status = 'loading'
  state.error = ''
  state.adopted = false
  try {
    const r = await planDay(answers.value, outline.value, i, { config: aiConfig(), signal: controller?.signal, avoid })
    if (!r.events.length) throw new Error('AI 沒排出這天的行程，請按「再試一次」')
    state.events = r.events
    state.tried.push(...r.events.map(e => e.title))
    state.status = 'ready'
  } catch (e) {
    const err = toAiError(e)
    if (err.kind === 'aborted') return
    state.status = 'error'
    state.error = err.message
  }
}

async function start() {
  controller?.abort()
  controller = new AbortController()
  step.value = 4
  outline.value = null
  outlineError.value = ''
  try {
    const o = await planOutline(answers.value, { config: aiConfig(), signal: controller.signal })
    outline.value = o
    title.value = o.title
    guidePicked.value = o.guides.map(() => true)
    dayStates.value = o.days.map(() => ({ status: 'loading', events: [], adopted: false, error: '', tried: [] }))
    // 一次排兩天，避免同時打太多請求
    let next = 0
    const worker = async () => {
      while (next < o.days.length) {
        const i = next++
        await loadDay(i)
      }
    }
    await Promise.all([worker(), worker()])
  } catch (e) {
    const err = toAiError(e)
    if (err.kind !== 'aborted') outlineError.value = err.message
  }
}

const reroll = (i: number) => loadDay(i, dayStates.value[i]?.tried.slice(-12))
const readyCount = computed(() => dayStates.value.filter(d => d.status === 'ready').length)
const adoptedCount = computed(() => dayStates.value.filter(d => d.adopted).length)
const adoptAll = () => dayStates.value.forEach(d => { if (d.status === 'ready') d.adopted = true })

const unadoptedDays = computed(() => dayStates.value.map((d, i) => (d.adopted ? -1 : i)).filter(i => i >= 0))
const unadoptedLabel = computed(() => unadoptedDays.value.map(i => `Day ${i + 1}`).join('、'))
const createConfirm = ref(false)
const createConfirmMessage = computed(() => adoptedCount.value
  ? `${unadoptedLabel.value} 還沒按「採用」，建立後這幾天會是空白的，要自己排。確定要建立嗎？（可以先按「全部採用」）`
  : '每一天都還沒按「採用」，建立後會是一份只有日期的空白行程（攻略卡還是會加進去）。確定要建立嗎？')

// 防呆：有沒採用的天先提醒
const requestCreate = () => {
  if (unadoptedDays.value.length) createConfirm.value = true
  else create()
}

async function create() {
  createConfirm.value = false
  if (!outline.value || creating.value) return
  creating.value = true
  try {
    const name = title.value.trim()
    const id = tripList.createTrip(name)
    store.initBlankTrip(id, name)
    const guides: Record<string, Guide> = {}
    outline.value.guides.forEach((g, i) => { if (guidePicked.value[i] && !guides[g.title]) guides[g.title] = toGuide(g, i) })
    const p = preset.value
    store.applyPlannedTrip({
      startDate: form.startDate,
      destination: p
        ? { id: p.id, country: p.country, city: form.city.trim(), language: p.language, languageName: p.languageName }
        : { id: 'custom', country: form.country.trim(), city: form.city.trim(), language: 'en-US', languageName: '英語' },
      days: dayStates.value.map(d => (d.adopted ? d.events : [])),
      guides,
      travelerCount: answers.value.travelerCount,
    })
    if (authStore.isSignedIn && sync.value) {
      try {
        await uploadLocalTrip(id)
      } catch (e) {
        console.error(e)
        notify.add('新行程暫時只存在這台裝置，稍後可在行程清單上傳', 'warning')
      }
    }
    notify.add(`已建立「${name}」`, 'success')
    emit('created', id)
    emit('close')
  } finally {
    creating.value = false
  }
}

const closeConfirm = ref(false)
const forceClose = () => {
  closeConfirm.value = false
  controller?.abort()
  emit('close')
}
const requestClose = () => {
  if (creating.value) return
  if (step.value === 4 && outline.value) closeConfirm.value = true
  else forceClose()
}

const openAiSettings = () => {
  controller?.abort()
  emit('close')
  store.setSettingsOpen(true, 'ai')
}
</script>
