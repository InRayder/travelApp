<template>
  <!-- 手機的攻略詳細：先放用得到的（排哪天、必做、去之前要知道），介紹收在最後 -->
  <transition name="slide-up">
    <div v-if="isOpen && item" class="fixed inset-0 flex items-end text-[#2E2C29]" :style="{ zIndex }" @keydown.esc="close">
      <div class="absolute inset-0 bg-black/40" @click="close"></div>
      <div ref="panel" role="dialog" aria-modal="true" :aria-label="item.key" tabindex="-1" class="relative w-full h-[min(94dvh,calc(100dvh-env(safe-area-inset-top)-10px))] flex flex-col rounded-t-3xl bg-[#FDFCF6] overflow-hidden outline-none" data-test="guide-detail">
        <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <div class="relative h-[190px]">
            <GuideThumb :guide="g" class="h-full text-7xl" />
            <div class="absolute inset-x-0 bottom-0 px-4 pt-14 pb-3 text-white bg-gradient-to-t from-black/75 to-transparent">
              <h2 class="text-[28px] leading-tight font-black break-words">{{ item.key }}</h2>
              <p class="text-[15px]">{{ g.location?.name }}</p>
            </div>
          </div>
          <a v-if="g.thumbnail_url && g.thumbnail_credit" :href="webUrl(g.thumbnail_page) || undefined" target="_blank" rel="noopener" class="block px-4 pt-1 text-right text-xs text-[#6A645A] truncate" data-test="guide-image-credit">圖：{{ g.thumbnail_credit }}</a>

          <div class="px-4 pt-3 pb-6">
            <button v-for="(s, i) in item.stops" :key="i" type="button" class="plan bg-[#D3E4F3]" data-test="detail-stop" @click="goStop(s)">
              <font-awesome-icon icon="fa-solid fa-calendar-check" class="text-xl" /><span class="flex-1 min-w-0"><b class="block text-[17px] tabular-nums">{{ dateText(store.days[s.day].dateStr) }} {{ formatTime(s.event.time, displayPrefs.timeFormat) }}</b><span class="block text-sm truncate">已經在行程裡：{{ s.event.title }}</span></span><font-awesome-icon icon="fa-solid fa-chevron-right" class="text-sm" />
            </button>
            <button v-if="!item.stops.length && g.status !== 'visited' && item.near" type="button" class="plan bg-[#FBE7A8]" :disabled="!store.canEditTrip" data-test="detail-near" @click="putOpen = true">
              <font-awesome-icon icon="fa-solid fa-route" class="text-xl" /><span class="flex-1 min-w-0"><b class="block text-[17px]">{{ item.near.km! < ON_WAY_KM ? '最順路' : '最近的' }}是 {{ dateText(store.days[item.near.day].dateStr) }}</b><span class="block text-sm truncate">離「{{ item.near.event!.title }}」{{ kmText(item.near.km!) }}</span></span>
            </button>

            <section>
              <h3>必做<small v-if="g.highlights?.length">做完就勾</small><ScopeMark kind="all" class="ml-2" /></h3>
              <button v-for="(h, i) in g.highlights || []" :key="i" type="button" class="ck" :class="done.has(h) ? 'is-on' : ''" role="checkbox" :aria-checked="done.has(h)" data-test="must-do" @click="tick(h)">
                <i><font-awesome-icon v-if="done.has(h)" icon="fa-solid fa-check" /></i>
                <span class="min-w-0"><b class="block break-words">{{ splitPoint(h)[0] }}</b><span v-if="splitPoint(h)[1]" class="block text-[15px] text-[#55504A] break-words">{{ splitPoint(h)[1] }}</span></span>
              </button>
              <template v-if="!g.highlights?.length">
                <template v-if="ai && store.canEditTrip">
                  <button v-if="!pasting" type="button" class="opt" data-test="paste-open" @click="pasting = true"><b>貼一段介紹，AI 幫你列重點</b><span>用 1 次 AI，也可以按「編輯」自己打</span></button>
                  <div v-else class="flex flex-col gap-2">
                    <textarea v-model="paste" rows="5" class="note" placeholder="把貼文或網頁的介紹貼在這" aria-label="介紹文字" data-test="paste-text"></textarea>
                    <button type="button" class="h-12 rounded-2xl bg-[#E6B422] font-black disabled:opacity-50" :disabled="paste.trim().length < 10 || busy" data-test="paste-go" @click="digest"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="mr-2" />{{ busy ? '正在整理…' : '整理成重點（用 1 次）' }}</button>
                    <SearchSuggestions feature="guide-import" />
                  </div>
                </template>
                <p v-else class="text-[15px] text-[#6A645A]">還沒寫重點{{ store.canEditTrip ? '，按「編輯」就能加' : '' }}。</p>
              </template>
            </section>

            <section v-if="tips.length">
              <h3>去之前要知道</h3>
              <p v-for="(t, i) in tips" :key="i" class="tip"><font-awesome-icon icon="fa-solid fa-lightbulb" class="mt-1 shrink-0 text-[#8A6A00]" /><span class="min-w-0 break-words">{{ t }}</span></p>
            </section>

            <section>
              <h3>筆記<small v-if="store.canEditTrip">點了就能寫{{ poolVisible ? '，旅伴也看得到' : '' }}</small></h3>
              <textarea v-if="store.canEditTrip" v-model="note" rows="3" class="note" placeholder="想記什麼就寫" aria-label="筆記" data-test="detail-note" @change="saveNote"></textarea>
              <p v-else class="text-[15px] whitespace-pre-line">{{ g.user_notes || '還沒有筆記。' }}</p>
            </section>

            <section v-if="poolVisible"><h3>大家想不想去</h3><GuideVotes :pool-id="item.poolId" /><GuideComments :pool-id="item.poolId" class="mt-4" /></section>

            <details v-if="g.desc" class="mt-6"><summary class="min-h-11 flex items-center gap-2 text-[17px] font-black">介紹<font-awesome-icon icon="fa-solid fa-chevron-down" class="text-xs" /></summary><p class="leading-relaxed whitespace-pre-line break-words">{{ g.desc }}</p></details>
            <p v-if="g.tags?.length" class="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-[15px] text-[#6A645A]"><span v-for="t in g.tags" :key="t">#{{ t }}</span></p>
            <button v-if="store.canEditTrip" type="button" class="mt-5 min-h-11 px-4 rounded-2xl font-bold text-[15px]" :class="g.status === 'visited' ? 'bg-[#DDEBD8] text-[#2F6B33]' : 'bg-[#F3ECDA]'" :aria-pressed="g.status === 'visited'" data-test="detail-visited" @click="visited"><font-awesome-icon icon="fa-solid fa-check" class="mr-2" />{{ g.status === 'visited' ? '去過了，按一下改回來' : '標成去過了' }}</button>
            <button v-if="store.canEditTrip" type="button" class="mt-2 ml-2 min-h-11 px-4 rounded-2xl bg-[#F3ECDA] font-bold text-[15px] text-[#8B2E1D]" data-test="detail-delete" @click="remove"><font-awesome-icon icon="fa-solid fa-trash" class="mr-2" />刪掉這個地方</button>
          </div>
        </div>

        <div class="shrink-0 flex gap-1.5 px-3 pt-2 pb-[max(12px,env(safe-area-inset-bottom))] bg-[#F3ECDA]">
          <a :href="mapUrl" target="_blank" rel="noopener" class="ft" data-test="detail-nav"><font-awesome-icon icon="fa-solid fa-diamond-turn-right" />導航</a>
          <a v-if="webUrl(g.original_url)" :href="webUrl(g.original_url)" target="_blank" rel="noopener" class="ft" data-test="detail-web"><font-awesome-icon :icon="source.icon" />{{ source.label }}</a>
          <button v-if="store.canEditTrip" type="button" class="ft" data-test="detail-edit" @click="saveNote(); emit('edit')"><font-awesome-icon icon="fa-solid fa-pen" />編輯</button>
          <button v-if="item.stops.length" type="button" class="flex-1 h-[52px] rounded-2xl bg-white font-black" data-test="detail-day" @click="goStop(item.stops[0])">看那一天</button>
          <button v-else-if="store.canEditTrip" type="button" class="flex-1 h-[52px] rounded-2xl bg-[#E6B422] font-black" data-test="detail-put" @click="putOpen = true">排進行程</button>
          <span v-else class="flex-1"></span>
          <button type="button" class="w-[52px] h-[52px] shrink-0 rounded-2xl bg-[#2E2C29] text-white text-lg" aria-label="關閉" data-test="detail-close" @click="close"><font-awesome-icon icon="fa-solid fa-xmark" /></button>
        </div>
      </div>
      <PutSheet :guideKey="putOpen ? item.key : ''" @close="putOpen = false" />
    </div>
  </transition>
</template>

<script setup lang="ts">
import ScopeMark from '../../scope/ScopeMark.vue'
import { computed, nextTick, onBeforeUnmount, ref, toRef, watch } from 'vue'
import { useAiAvailable } from '../../../composables/useAiAvailable'
import { useRemoveGuide } from '../../../composables/useRemoveGuide'
import { useGuidePlan } from '../../../composables/useGuidePlan'
import { buzz, phoneToast } from '../../../composables/usePhone'
import { useDynamicZIndex } from '../../../composables/useZIndex'
import { generateGuideFromContent } from '../../../services/aiService'
import { displayPrefs } from '../../../services/displayPrefs'
import { toAiError } from '../../../services/geminiClient'
import { poolVisible } from '../../../services/ideaPool'
import type { Guide } from '../../../stores/types'
import { dateText } from '../../../utils/dayLabel'
import { webUrl } from '../../../utils/discounts'
import { ON_WAY_KM, splitPoint, tipLines, type GuideStop } from '../../../utils/guidePlan'
import { kmText } from '../../../utils/routeOrder'
import { formatTime } from '../../../utils/time'
import GuideComments from '../../pool/GuideComments.vue'
import GuideVotes from '../../pool/GuideVotes.vue'
import SearchSuggestions from '../../SearchSuggestions.vue'
import GuideThumb from './GuideThumb.vue'
import PutSheet from './PutSheet.vue'

const props = defineProps<{ isOpen: boolean; guideKey: string }>()
const emit = defineEmits<{ close: []; edit: [] }>()
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const { store, itemOf, patch, openStop } = useGuidePlan()
const ai = useAiAvailable()
const panel = ref<HTMLElement | null>(null)
/** 直接看行程裡的資料，旅伴改了也會跟著變 */
const item = computed(() => itemOf(props.guideKey))
const g = computed<Guide>(() => item.value!.guide)
const tips = computed(() => tipLines(g.value.tips))
const putOpen = ref(false)

// ---- 筆記：離開輸入框或關掉就存；正在寫的時候不被旅伴的更新蓋掉 ----
const note = ref('')
let loaded = ''
const load = () => { loaded = item.value?.guide.user_notes || ''; note.value = loaded }
function saveNote() {
  if (!item.value || note.value === loaded) return
  loaded = note.value
  patch(props.guideKey, { user_notes: note.value.trim() })
}
watch(() => [props.isOpen, props.guideKey] as const, async ([open]) => {
  if (!open) return
  load()
  putOpen.value = pasting.value = false
  paste.value = ''
  await nextTick()
  panel.value?.focus({ preventScroll: true })
}, { flush: 'post' })
watch(() => item.value?.guide.user_notes, v => { if (note.value === loaded && (v || '') !== loaded) load() })
onBeforeUnmount(saveNote)
const close = () => { saveNote(); emit('close') }

const removeGuide = useRemoveGuide()
function remove() { if (removeGuide(props.guideKey)) { loaded = note.value; emit('close') } }

const done = computed(() => new Set(g.value.done || []))
function tick(h: string) {
  if (!store.guardEdit()) return
  const next = new Set(done.value)
  if (!next.delete(h)) next.add(h)
  patch(props.guideKey, { done: (g.value.highlights || []).filter(x => next.has(x)) })
  buzz()
}

function visited() {
  const was = g.value.status
  patch(props.guideKey, { status: was !== 'visited' ? 'visited' : item.value!.stops.length ? 'planned' : 'want_to_go' })
  phoneToast(was === 'visited' ? '改回還沒去' : `${props.guideKey}去過了`, () => patch(props.guideKey, { status: was }))
}

// ---- 還沒有重點：貼文字請 AI 列 ----
const pasting = ref(false), paste = ref(''), busy = ref(false)
async function digest() {
  const key = props.guideKey, s = store.settings.aiSettings
  busy.value = true
  try {
    const r = await generateGuideFromContent(s?.apiKey || '', s?.model || '', `景點：${key}\n${paste.value.trim()}`, g.value.original_url || '', s?.enableGoogleSearch)
    const now = store.attractionGuides[key]
    if (!now) return
    if (!r.highlights?.length) return phoneToast('這段文字看不出重點，換一段試試')
    // 只補空的，自己寫過的不動
    patch(key, { highlights: r.highlights, tips: now.tips || r.tips, desc: now.desc || r.desc, tags: now.tags?.length ? now.tags : r.tags })
    pasting.value = false
  } catch (e) {
    phoneToast(toAiError(e).message)
  } finally {
    busy.value = false
  }
}

const mapUrl = computed(() => {
  // 用名稱，不用座標：座標開起來看不出是哪裡
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(g.value.location?.name || props.guideKey)}`
})
const source = computed(() => g.value.media_type === 'instagram' ? { icon: ['fab', 'instagram'], label: '貼文' } : g.value.media_type === 'youtube' ? { icon: ['fab', 'youtube'], label: '影片' } : { icon: 'fa-solid fa-globe', label: '網頁' })
const goStop = (s: GuideStop) => { close(); void openStop(s) }
</script>

<style scoped>
section { margin-top: 24px; }
h3 { margin-bottom: 8px; font-size: 19px; font-weight: 900; }
h3 small { margin-left: 8px; font-size: 13px; font-weight: 400; color: #6A645A; }
.plan { width: 100%; min-height: 62px; margin-bottom: 8px; padding: 10px 14px; display: flex; align-items: center; gap: 12px; text-align: left; border-radius: 18px; }
.ck { width: 100%; min-height: 52px; padding: 9px 0; display: flex; gap: 12px; text-align: left; border-bottom: 1.5px solid #EAE3D0; }
.ck i { width: 28px; height: 28px; flex: none; display: grid; place-items: center; border: 2px solid #A89F8A; border-radius: 9px; background: #fff; font-size: 15px; }
.ck.is-on i { border-color: #2F6B33; background: #2F6B33; color: #fff; }
.ck.is-on b { font-weight: 700; color: #6A645A; }
.opt { width: 100%; min-height: 62px; padding: 10px 14px; text-align: left; border-radius: 18px; border: 1.5px dashed #CFC6AF; }
.opt span { display: block; font-size: 14px; color: #6A645A; }
.tip { padding: 7px 0; display: flex; gap: 10px; }
.note { width: 100%; padding: 12px 14px; border: 1.5px solid #EAE3D0; border-radius: 16px; background: #fff; font-size: 16px; line-height: 1.5; resize: none; }
.ft { width: 54px; height: 52px; flex: none; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; border-radius: 16px; background: #FDFCF6; font-size: 13px; font-weight: 700; }
.ft :deep(svg) { font-size: 17px; }
details summary { list-style: none; cursor: pointer; }
details summary::-webkit-details-marker { display: none; }
</style>
