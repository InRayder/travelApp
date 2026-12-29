<template>
  <!-- 計程車卡：挑一站 -->
  <TodaySheet :isOpen="showCards.mode === 'pick'" title="要去哪？給司機看" data-test="card-pick" @close="close">
    <p v-if="!days.length" class="py-4 text-[15px] text-[#6E695F]">行程裡還沒有站。先到行程加一站，就能給司機看地址。</p>
    <section v-for="d in days" :key="d.day">
      <h3 class="mt-3 first:mt-0 text-sm text-[#6E695F]">{{ d.label }}</h3>
      <button v-for="e in d.events" :key="e.id" type="button" class="w-full min-h-[58px] py-1.5 flex items-center gap-3 text-left border-b border-[#EFE8D8]" data-test="card-stop" @click="openTaxi(e)">
        <span class="flex-1 min-w-0"><b class="block truncate">{{ e.title }}</b><span class="block text-[13px] text-[#6E695F] truncate">{{ e.local?.addr || '還沒有當地地址，補一次就記得' }}</span></span>
        <font-awesome-icon :icon="e.local?.addr ? 'fa-solid fa-chevron-right' : 'fa-solid fa-pen'" class="text-sm text-[#8A8478]" />
      </button>
    </section>
    <button v-if="more" type="button" class="mt-3 w-full h-12 rounded-2xl bg-[#F3ECDA] font-bold" data-test="card-all" @click="all = true">看其他天</button>
  </TodaySheet>

  <!-- 補當地的店名和地址 -->
  <TodaySheet :isOpen="showCards.mode === 'fill'" title="當地寫法的店名和地址" scope="all" data-test="card-fill" @close="close">
    <p class="text-[15px] text-[#55504A]">「{{ showCards.title }}」補一次就好。可以從 Google 地圖或訂房信複製{{ dest.languageName }}地址。</p>
    <button type="button" class="mt-3 w-full h-12 rounded-2xl bg-[#F3ECDA] font-bold flex items-center justify-center gap-2 disabled:opacity-60" :disabled="finding" data-test="card-find" @click="find"><font-awesome-icon :icon="finding ? 'fa-solid fa-spinner' : 'fa-solid fa-magnifying-glass'" :spin="finding" />{{ finding ? '找找看…' : '幫我找' }}</button>
    <p v-if="hint" class="mt-2 text-sm font-bold" :class="found ? 'text-[#7A5A00]' : 'text-[#B5473A]'" role="status" data-test="card-hint">{{ hint }}</p>
    <label class="mt-3 block text-sm font-bold" for="card-name">店名</label>
    <input id="card-name" v-model="name" maxlength="80" class="mt-1 w-full h-12 px-4 rounded-2xl border border-[#D8CFBA] bg-white text-base" data-test="card-name" />
    <label class="mt-3 block text-sm font-bold" for="card-addr">地址</label>
    <textarea id="card-addr" v-model="addr" rows="2" maxlength="200" class="mt-1 w-full px-4 py-2.5 rounded-2xl border border-[#D8CFBA] bg-white text-base" data-test="card-addr"></textarea>
    <button type="button" class="mt-4 w-full h-14 rounded-2xl bg-[#E6B422] font-black text-[17px] disabled:opacity-50" :disabled="!addr.trim()" data-test="card-save" @click="saveLocal">存起來，給司機看</button>
    <button type="button" class="mt-1 -mb-2 w-full h-11 text-sm font-bold text-[#6E695F]" @click="showCards.mode = 'taxi'">先用行程上的字</button>
  </TodaySheet>

  <!-- 飲食卡：勾一次就記住 -->
  <TodaySheet :isOpen="showCards.mode === 'diet'" title="有什麼不能吃？" scope="me" data-test="card-diet" @close="close">
    <p class="text-[15px] text-[#55504A]">點一下是「不吃」，再點一下是「過敏」，第三下取消。勾一次就記住。</p>
    <div class="mt-3 grid grid-cols-3 gap-2">
      <button v-for="f in FOODS" :key="f.id" type="button" class="min-h-[88px] px-1 py-2 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 text-[15px] font-bold leading-tight" :class="diet[f.id] === 'allergy' ? 'bg-[#F9C9BE] border-[#B5473A]' : diet[f.id] ? 'bg-[#F6E3A6] border-[#C99A12]' : 'bg-white border-[#ECE5D3]'" :data-test="`food-${f.id}`" @click="tap(f.id)">
        <font-awesome-icon :icon="f.icon" class="text-xl" />{{ f.zh }}<span class="text-[13px] font-black" :class="diet[f.id] ? '' : 'invisible'">{{ diet[f.id] === 'allergy' ? '過敏' : '不吃' }}</span>
      </button>
    </div>
    <button type="button" class="mt-4 w-full h-14 rounded-2xl bg-[#E6B422] font-black text-[17px] disabled:opacity-50" :disabled="!picked" data-test="food-show" @click="showCards.mode = 'food'">拿給店員看</button>
    <p class="mt-3 text-[13px] leading-relaxed text-[#6E695F]">只存在這台裝置。{{ dietLang(dest.lang) !== dest.lang ? `這張卡沒有${dest.languageName}，會用英文。` : '' }}店員也可能弄錯，過敏嚴重的話，藥帶在身上，不確定就不要吃。</p>
  </TodaySheet>

  <!-- 全螢幕大字：白底、可以轉過去給對面的人看 -->
  <div v-if="big" ref="viewer" role="dialog" aria-modal="true" :aria-label="showCards.mode === 'taxi' ? '給司機看的地址' : '給店員看的飲食卡'" tabindex="-1" class="fixed inset-0 bg-[#FFFDF6] text-[#111] outline-none overflow-y-auto" :style="{ zIndex }" data-test="card-big" @keydown.esc="close">
    <div class="min-h-full max-w-[720px] mx-auto px-4 pt-[max(12px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] flex flex-col transition-transform duration-300 motion-reduce:transition-none" :class="{ 'rotate-180': flip }">
      <header class="flex justify-between gap-2">
        <button type="button" class="h-11 px-4 rounded-full bg-[#F1EDE2] font-bold text-sm flex items-center gap-2" data-test="card-close" @click="close"><font-awesome-icon icon="fa-solid fa-xmark" />關掉</button>
        <button type="button" class="h-11 px-4 rounded-full bg-[#F1EDE2] font-bold text-sm flex items-center gap-2" :aria-pressed="flip" data-test="card-flip" @click="flip = !flip"><font-awesome-icon icon="fa-solid fa-rotate" />{{ flip ? '轉回來' : '轉向對方' }}</button>
      </header>

      <template v-if="showCards.mode === 'taxi'">
        <p class="mt-4 text-[28px] sm:text-[34px] leading-snug font-black text-balance" :lang="dest.language" data-test="taxi-line">{{ taxiLine(dest.lang) }}</p>
        <p class="text-sm text-[#6B665D]">請載我到這裡</p>
        <div class="my-4 px-4 py-5 rounded-[20px] bg-[#F6D568]" :lang="dest.language">
          <div class="text-[36px] sm:text-[48px] leading-tight font-black break-words" data-test="taxi-name">{{ local?.name || plainTitle(showCards.title) }}</div>
          <div v-if="local?.addr || showCards.location" class="mt-2 text-[24px] sm:text-[30px] leading-snug font-bold break-words whitespace-pre-line" data-test="taxi-addr">{{ local?.addr || showCards.location }}</div>
        </div>
        <p class="text-sm text-[#6B665D]">{{ showCards.title }}<button v-if="event && store.canEditTrip" type="button" class="h-11 px-2 font-bold underline text-[#2E2C29]" data-test="taxi-edit" @click="openFill">{{ local?.addr ? '改地址' : '補當地地址' }}</button></p>
        <div class="mt-auto pt-4 grid grid-cols-2 gap-2">
          <button type="button" class="h-14 rounded-2xl bg-[#F1EDE2] font-black flex items-center justify-center gap-2" data-test="taxi-speak" @click="say(taxiLine(dest.lang))"><font-awesome-icon icon="fa-solid fa-volume-high" />唸出來</button>
          <a :href="mapUrl" target="_blank" rel="noopener" class="h-14 rounded-2xl bg-[#2E2C29] text-white font-black flex items-center justify-center gap-2" data-test="taxi-map"><font-awesome-icon icon="fa-solid fa-map-location-dot" />給司機看地圖</a>
        </div>
      </template>

      <template v-else>
        <div :lang="lang" class="mt-4">
          <div v-for="b in boxes" :key="b.level" class="mb-3 px-4 py-3.5 rounded-[20px]" :class="b.level === 'allergy' ? 'bg-[#F9C9BE]' : 'bg-[#F6E3A6]'" :data-test="`food-box-${b.level}`">
            <div class="text-[20px] font-black">{{ text[b.level] }}</div>
            <div class="leading-[1.2] font-black break-words" :class="picked > 5 ? 'text-[28px]' : 'text-[34px] sm:text-[46px]'"><div v-for="f in b.list" :key="f.id">{{ f[lang] }}</div></div>
            <div v-if="lang !== 'zh'" lang="zh-TW" class="mt-1 text-sm">{{ b.level === 'allergy' ? '過敏' : '不吃' }}：{{ b.list.map(f => f.zh).join('、') }}</div>
          </div>
          <p class="text-[25px] leading-snug font-black">{{ text.ask }}</p>
          <p class="text-[17px] leading-snug font-bold">{{ text.also }}</p>
        </div>
        <p class="mt-1 text-sm text-[#6B665D]">這道菜裡有嗎？請店員直接點下面</p>
        <div class="mt-auto pt-4">
          <div v-if="answer" class="mb-3 px-4 py-3 rounded-2xl text-white text-lg font-black" :class="answer === 'no' ? 'bg-[#3E5A28]' : 'bg-[#A33A2C]'" role="status" data-test="food-answer">{{ ANSWER[answer] }}</div>
          <div class="grid grid-cols-3 gap-2" :lang="lang">
            <button v-for="a in (['yes', 'no', 'unsure'] as const)" :key="a" type="button" class="min-h-16 px-1 rounded-2xl text-[15px] sm:text-lg leading-tight font-black text-white" :class="a === 'yes' ? 'bg-[#A33A2C]' : a === 'no' ? 'bg-[#3E5A28]' : 'bg-[#5E5A53]'" :data-test="`food-${a}`" @click="answer = a">{{ text[a] }}</button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { openTaxi, showCards } from '../../composables/useShowCards'
import { useStayAwake } from '../../composables/useStayAwake'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { diet, saveDiet } from '../../services/diet'
import { voiceFor } from '../../services/displayPrefs'
import { findLocal } from '../../services/placeSearch'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { dateText } from '../../utils/dayLabel'
import { stopMapUrl } from '../../utils/mapLink'
import { DIET_TEXT, dietLang, foodsAt, FOODS, nextLevel, plainTitle, taxiLine } from '../../utils/showCards'
import { speak } from '../../utils/speech'
import { tripPhase } from '../../utils/today'
import TodaySheet from '../today/TodaySheet.vue'

const store = useTripStore()
const dest = computed(() => store.destination)
const close = () => { showCards.mode = '' }
// 換到別的行程，這一站就不在了
watch(() => store.id, close)

// ---- 挑一站：旅途中先列今天和明天 ----
const all = ref(false)
watch(() => showCards.mode, m => { if (m === 'pick') all.value = false })
const every = computed(() => store.days.map((d, day) => ({ day, label: dateText(d.dateStr), events: d.events.filter(e => e.id) })).filter(d => d.events.length))
const near = computed(() => {
  const p = tripPhase(store.startDate, store.days.length, new Date())
  return p.phase === 'during' && showCards.mode === 'pick' ? every.value.filter(d => d.day === p.dayIndex || d.day === p.dayIndex + 1) : every.value
})
const days = computed(() => all.value || !near.value.length ? every.value : near.value)
const more = computed(() => days.value.length < every.value.length)

const place = computed(() => {
  for (const [day, d] of store.days.entries()) { const event = d.events.find(e => e.id && e.id === showCards.id); if (event) return { day, event } }
  return null
})
const event = computed(() => place.value?.event || null)
const local = computed(() => event.value?.local || null)

// ---- 補地址 ----
const name = ref(''), addr = ref(''), hint = ref(''), finding = ref(false), found = ref(false)
let abort: AbortController | null = null
watch(() => showCards.mode, m => {
  abort?.abort()
  finding.value = found.value = false
  hint.value = ''
  if (m !== 'fill') return
  name.value = local.value?.name || plainTitle(showCards.title)
  addr.value = local.value?.addr || ''
})
const openFill = () => { showCards.mode = 'fill' }
async function find() {
  const e = event.value, mine = abort = new AbortController()
  if (!e) return
  finding.value = true
  hint.value = ''
  try {
    const hit = await findLocal(plainTitle(e.title), dest.value.lang, { country: dest.value.id, near: e.lat != null && e.lng != null ? { lat: e.lat, lng: e.lng } : null, signal: mine.signal })
    if (mine.signal.aborted) return
    found.value = !!hit
    if (!hit) { hint.value = '找不到，從 Google 地圖複製貼上最準'; return }
    if (hit.name) name.value = hit.name
    addr.value = hit.addr
    hint.value = hit.sure ? '找到了，可能少了門牌，看一下對不對' : '用店名找不到，這是地圖上附近的地址，請核對'
  } catch { if (!mine.signal.aborted) hint.value = '現在查不到，可以自己貼上' }
  finally { if (abort === mine) finding.value = false }
}
function saveLocal() {
  const p = place.value
  if (!p) return
  store.updateEvent(p.day, p.event.id!, { local: { name: name.value.trim(), addr: addr.value.trim() } })
  showCards.mode = 'taxi'
}
const mapUrl = computed(() => event.value ? stopMapUrl(event.value) : stopMapUrl({ location: showCards.location, title: showCards.title }))
function say(text: string) {
  const l = dest.value.language
  if (!speak(text, l, voiceFor(l, store.settings.voiceURI))) useNotificationStore().add('這個瀏覽器不能唸出來', 'error')
}

// ---- 飲食 ----
const lang = computed(() => dietLang(dest.value.lang))
const text = computed(() => DIET_TEXT[lang.value])
const picked = computed(() => Object.keys(diet.value).length)
const boxes = computed(() => (['allergy', 'avoid'] as const).map(level => ({ level, list: foodsAt(diet.value, level) })).filter(b => b.list.length))
const tap = (id: string) => { if (!saveDiet(nextLevel(diet.value, id))) useNotificationStore().add('這台裝置存不了，這次還是能用', 'error') }
const ANSWER = { yes: '店員說：裡面有，換一道', no: '店員說：沒有加', unsure: '店員說：不確定，先不要點' }
const answer = ref<keyof typeof ANSWER | ''>('')

// ---- 全螢幕 ----
const big = computed(() => showCards.mode === 'taxi' || showCards.mode === 'food')
const { zIndex } = useDynamicZIndex(big)
useStayAwake(big)
const flip = ref(false), viewer = ref<HTMLElement | null>(null)
let back: HTMLElement | null = null
watch(big, async on => {
  flip.value = false
  answer.value = ''
  if (!on) { back?.focus?.({ preventScroll: true }); back = null; return }
  back = document.activeElement as HTMLElement | null
  await nextTick()
  viewer.value?.focus({ preventScroll: true })
})
</script>
