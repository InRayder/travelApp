<template>
  <form class="rounded-2xl bg-white border border-[#EDE6D3] p-4 flex flex-col gap-3" data-test="card-form" @submit.prevent="save">
    <label class="cf-l">卡片名稱（不要填卡號）
      <input v-model="f.name" maxlength="40" class="cf" placeholder="例如 ○○銀行 旅遊卡" data-test="card-name" />
    </label>
    <button v-if="aiAvailable" type="button" class="h-10 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-50" :disabled="!f.name.trim() || loading" data-test="card-lookup" @click="ask">
      <font-awesome-icon :icon="loading ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :spin="loading" class="mr-1" />{{ loading ? '查回饋中，最久約 2 分鐘…' : 'AI 查這張卡（1 次 AI）' }}
    </button>
    <p v-if="message" class="text-xs" :class="failed ? 'text-red-600' : 'text-[#8A6A06]'" data-test="card-message">{{ message }}</p>
    <div v-if="found" class="rounded-xl bg-[#FFF9E8] px-3 py-2.5 flex flex-col gap-1.5 text-xs text-[#55504A]" data-test="card-verify">
      <div class="font-bold">存之前到銀行官網對這 4 項</div>
      <div>回饋 %、海外手續費、每期上限、活動到哪一天。也看一下要不要先登錄。</div>
      <EvidenceNote :quote="found.quote" :reference="found.reference" />
      <PassSiteLink v-if="site" :pass="{ name: `${f.name.trim()} 信用卡`, source: f.source }" class="self-start" />
    </div>
    <SearchSuggestions v-if="asked" feature="card-lookup" show-sources />
    <div class="flex gap-2">
      <label class="cf-l flex-1 min-w-0">海外回饋 %
        <input v-model="f.rate" type="number" inputmode="decimal" min="0" max="100" step="any" class="cf tabular-nums" placeholder="3" data-test="card-rate" />
      </label>
      <label class="cf-l flex-1 min-w-0">海外手續費 %
        <input v-model="f.fee" type="number" inputmode="decimal" min="0" max="100" step="any" class="cf tabular-nums" data-test="card-fee" />
      </label>
    </div>
    <div class="flex gap-2">
      <label class="cf-l flex-1 min-w-0">加碼通路共 %（選填）
        <input v-model="f.bonusRate" type="number" inputmode="decimal" min="0" max="100" step="any" class="cf tabular-nums" placeholder="例如 8" data-test="card-bonus" />
      </label>
      <label class="cf-l flex-1 min-w-0">每期上限 NT$（選填）
        <input v-model="f.cap" type="number" inputmode="numeric" min="0" class="cf tabular-nums" placeholder="例如 500" data-test="card-cap" />
      </label>
    </div>
    <label class="cf-l">加碼條件（選填）
      <input v-model="f.note" maxlength="160" class="cf" placeholder="例如 藥妝、百貨 8%，要先登錄" />
    </label>
    <label class="cf-l">活動到哪一天（選填）
      <input v-model="f.until" type="date" class="cf" data-test="card-until" />
    </label>
    <label class="cf-l">銀行官網（建議填，方便之後核對）
      <span class="flex gap-2">
        <input v-model="f.source" type="url" maxlength="500" class="cf flex-1 min-w-0" placeholder="https://" data-test="card-source" />
        <a v-if="site" :href="site.url" target="_blank" rel="noopener noreferrer" class="h-10 px-3 rounded-xl bg-[#F4F0E4] text-xs font-bold text-[#33312D] flex items-center shrink-0" data-test="card-site">{{ site.official ? '打開核對' : '找官網' }}</a>
      </span>
    </label>
    <div class="flex gap-2">
      <button type="button" class="flex-1 h-11 rounded-xl bg-[#F4F0E4] text-sm font-bold" @click="emit('cancel')">取消</button>
      <button type="submit" class="flex-[2] h-11 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-40" :disabled="!f.name.trim() || f.rate === ''" data-test="card-save">存起來</button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed, onUnmounted, reactive, ref } from 'vue'
import SearchSuggestions from '../SearchSuggestions.vue'
import EvidenceNote from '../savings/EvidenceNote.vue'
import PassSiteLink from '../savings/PassSiteLink.vue'
import { useTripStore } from '../../stores/trip'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { toAiError } from '../../services/geminiClient'
import { lookupCard, type Evidence } from '../../services/dealAi'
import { DEFAULT_FEE, cleanCard, type MyCard } from '../../utils/cards'
import { passSite } from '../../utils/passCalc'
import { localIsoDate } from '../../utils/today'

const props = defineProps<{ initial?: MyCard }>()
const emit = defineEmits<{ save: [card: MyCard]; cancel: [] }>()

const store = useTripStore()
const aiAvailable = useAiAvailable()
const i = props.initial
const f = reactive<{ name: string; rate: number | ''; fee: number | ''; bonusRate: number | ''; cap: number | ''; note: string; until: string; source: string }>({
  name: i?.name || '', rate: i?.rate ?? '', fee: i?.fee ?? DEFAULT_FEE, bonusRate: i?.bonusRate ?? '', cap: i?.cap ?? '', note: i?.note || '', until: i?.until || '', source: i?.source || '',
})
const site = computed(() => (f.name.trim() ? passSite({ name: `${f.name.trim()} 信用卡`, source: f.source }) : null))

const loading = ref(false)
const failed = ref(false)
const asked = ref(false)
const message = ref('')
/** AI 查到的原文與參考網頁：只給這次核對用，不會存 */
const found = ref<Evidence | null>(null)
const controller = new AbortController()
onUnmounted(() => controller.abort())

async function ask() {
  loading.value = true
  failed.value = false
  message.value = ''
  found.value = null
  try {
    const got = await lookupCard(f.name.trim(), { config: store.settings.aiSettings, place: store.destination.placeZh || store.destination.placeEn, date: store.startDate, signal: controller.signal })
    asked.value = true
    if (!got) {
      message.value = '查不到這張卡的海外回饋，要自己填。'
      return
    }
    Object.assign(f, { bonusRate: '', cap: '', note: '', until: '', source: '' }, got.card)
    found.value = got
    message.value = got.card.source ? 'AI 查到的填好了，核對過再存。' : 'AI 查到的填好了，但沒找到銀行官網，請自己找官網核對。'
  } catch (e) {
    const err = toAiError(e)
    if (err.kind === 'aborted') return
    failed.value = true
    message.value = err.message
  } finally {
    loading.value = false
  }
}

function save() {
  const card = cleanCard({ ...f, id: i?.id || crypto.randomUUID(), checkedAt: localIsoDate(new Date()) })
  if (card) emit('save', card)
}
</script>

<style scoped>
.cf-l { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.75rem; color: #6E695F; }
.cf { height: 2.5rem; width: 100%; padding: 0 0.75rem; border-radius: 0.75rem; border: 1px solid #E8E1CF; background: #fff; font-size: 0.875rem; color: #33312D; }
</style>
