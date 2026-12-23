<template>
  <section class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-4" data-test="today-last-train">
    <div class="flex items-start gap-3">
      <span class="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-train-subway" /></span>
      <div class="flex-1 min-w-0">
        <div class="text-xs text-[#6E695F]">回住宿的末班車</div>
        <template v-if="saved && !draft">
          <div class="text-2xl font-black tabular-nums" data-test="last-train-time">{{ saved.time }}</div>
          <div v-if="saved.line || saved.from" class="text-sm font-bold truncate">{{ [saved.line, saved.from ? `${saved.from}上車` : ''].filter(Boolean).join('・') }}</div>
          <div v-if="saved.note" class="text-xs text-[#6E695F] mt-0.5">{{ saved.note }}</div>
          <div class="text-[11px] text-[#9A9385] mt-1">開了旅途提醒的話，末班前 40 分鐘會通知你</div>
        </template>
        <div v-else-if="!draft" class="text-sm text-[#6E695F]" data-test="last-train-empty">
          從「{{ fromLabel }}」回「{{ toLabel }}」最晚幾點要上車？查好後，開了旅途提醒會在末班前 40 分鐘通知你。
        </div>
      </div>
    </div>

    <!-- 確認或自己填 -->
    <div v-if="draft" class="mt-3 flex flex-col gap-2" data-test="last-train-draft">
      <p v-if="draftFromAi" class="text-xs text-[#6E695F]">AI 查到的結果，請點下面的連結對一下時刻表再存。</p>
      <label class="flex items-center gap-2 text-sm">
        <span class="w-14 shrink-0 text-[#6E695F]">發車</span>
        <input v-model="draft.time" type="time" class="flex-1 h-10 px-3 rounded-xl border border-[#E8E1CF] bg-white" data-test="last-train-input-time" />
      </label>
      <label class="flex items-center gap-2 text-sm">
        <span class="w-14 shrink-0 text-[#6E695F]">路線</span>
        <input v-model="draft.line" maxlength="40" placeholder="例如 地下鐵空港線" class="flex-1 min-w-0 h-10 px-3 rounded-xl border border-[#E8E1CF] bg-white" data-test="last-train-input-line" />
      </label>
      <label class="flex items-center gap-2 text-sm">
        <span class="w-14 shrink-0 text-[#6E695F]">上車站</span>
        <input v-model="draft.from" maxlength="40" placeholder="例如 天神站" class="flex-1 min-w-0 h-10 px-3 rounded-xl border border-[#E8E1CF] bg-white" data-test="last-train-input-from" />
      </label>
      <p v-if="draft.note" class="text-xs text-[#6E695F]">{{ draft.note }}</p>
      <div class="flex gap-2">
        <button type="button" class="flex-1 h-10 rounded-xl bg-[#F4F0E4] text-sm font-bold" data-test="last-train-cancel" @click="draft = null">取消</button>
        <button type="button" class="flex-1 h-10 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-40" :disabled="!validTime" data-test="last-train-save" @click="save">存起來</button>
      </div>
    </div>

    <!-- 人工查證：AI 給的來源、Google 地圖路線、Google 搜尋 -->
    <div v-if="links.length" class="mt-3 flex flex-wrap gap-1.5" data-test="last-train-links">
      <span class="w-full text-[11px] text-[#9A9385]">{{ draft ? '存之前可以點這些自己查證：' : '自己查證：' }}</span>
      <a v-for="l in links" :key="l.url" :href="l.url" target="_blank" rel="noopener noreferrer"
        class="h-8 px-3 rounded-full bg-[#F4F0E4] text-xs font-bold flex items-center gap-1.5 max-w-full" data-test="last-train-link">
        <font-awesome-icon :icon="l.icon" class="text-[11px] shrink-0" /><span class="truncate">{{ l.label }}</span>
      </a>
    </div>

    <SearchSuggestions v-if="draft && draftFromAi" feature="last-train" show-sources class="mt-3" />

    <p v-if="message" class="mt-2 text-xs" :class="messageError ? 'text-red-500' : 'text-[#6E695F]'" data-test="last-train-message">{{ message }}</p>

    <div v-if="canEdit && !draft" class="mt-3 flex gap-2">
      <button v-if="aiAvailable" type="button" class="flex-1 h-10 rounded-xl bg-[#2E2C29] text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50"
        :disabled="loading" data-test="last-train-ai" @click="askAi">
        <font-awesome-icon :icon="loading ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :spin="loading" />
        {{ loading ? '查詢中…' : saved ? 'AI 重查' : 'AI 查末班車' }}
      </button>
      <button type="button" class="h-10 px-4 rounded-xl bg-[#F4F0E4] text-sm font-bold" data-test="last-train-manual" @click="startManual">{{ saved ? '修改' : '自己填' }}</button>
      <button v-if="saved" type="button" class="h-10 w-10 rounded-xl bg-[#F4F0E4] flex items-center justify-center" aria-label="清掉末班車" data-test="last-train-clear" @click="clear">
        <font-awesome-icon icon="fa-solid fa-xmark" />
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import SearchSuggestions from '../SearchSuggestions.vue'
import { computed, ref } from 'vue'
import { useTripStore } from '../../stores/trip'
import type { Event } from '../../stores/types'
import { findLastTrain } from '../../services/lastTrainAi'
import { lastStopOf, normalizeHm, verifyLinks } from '../../utils/lastTrain'
import { toAiError } from '../../services/geminiClient'

const props = defineProps<{
  dayIndex: number
  /** 今晚住的地方（沒有就只寫「住宿」） */
  stay: Event | null
  isoDate: string
  place?: string
  canEdit: boolean
  aiAvailable: boolean
}>()

const store = useTripStore()
const day = computed(() => store.days[props.dayIndex])
const saved = computed(() => day.value?.lastTrain || null)
const lastStop = computed(() => lastStopOf(day.value))
const fromPlace = computed(() => {
  const stop = lastStop.value
  return stop ? (stop.lat && stop.lng ? `${stop.lat},${stop.lng}` : stop.location || stop.title) : ''
})
const toPlace = computed(() => {
  const st = props.stay
  return st ? (st.lat && st.lng ? `${st.lat},${st.lng}` : st.location || st.title) : ''
})
const links = computed(() => (draft.value || saved.value) ? verifyLinks(draft.value || saved.value, fromPlace.value, toPlace.value) : [])
const fromLabel = computed(() => lastStop.value?.title || props.place || '最後一站')
const toLabel = computed(() => props.stay?.title || '住宿')

type Draft = { time: string; line: string; from: string; note: string; source: string }
const draft = ref<Draft | null>(null)
const draftFromAi = ref(false)
const loading = ref(false)
const message = ref('')
const messageError = ref(false)
const validTime = computed(() => !!normalizeHm(draft.value?.time))

function startManual() {
  const s = saved.value
  draft.value = { time: s?.time || '', line: s?.line || '', from: s?.from || '', note: s?.note || '', source: s?.source || '' }
  draftFromAi.value = false
  message.value = ''
}

async function askAi() {
  loading.value = true
  message.value = ''
  try {
    const stop = lastStop.value
    const found = await findLastTrain({
      config: store.settings.aiSettings,
      from: stop ? [stop.title, stop.location].filter(Boolean).join('，') : (props.place || ''),
      to: props.stay ? [props.stay.title, props.stay.location].filter(Boolean).join('，') : '市中心的住宿',
      date: props.isoDate,
      place: props.place,
    })
    if (!found) {
      message.value = '查不到可靠的末班時間，可以按「自己填」。'
      messageError.value = false
      return
    }
    draft.value = { time: found.time, line: found.line || '', from: found.from || '', note: found.note || '', source: found.source || '' }
    draftFromAi.value = true
  } catch (e) {
    message.value = toAiError(e).message
    messageError.value = true
  } finally {
    loading.value = false
  }
}

function save() {
  if (!draft.value || !validTime.value) return
  store.setDayLastTrain(props.dayIndex, { ...draft.value, time: normalizeHm(draft.value.time) })
  draft.value = null
  message.value = ''
}

function clear() {
  store.setDayLastTrain(props.dayIndex, null)
}
</script>
