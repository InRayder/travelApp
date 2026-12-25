<template>
  <!-- 旅途中的「今天」：手繪便當格。每格一眼看重點，點下去看細節或直接做事 -->
  <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 lg:gap-4 auto-rows-[190px] sm:auto-rows-[210px] lg:auto-rows-[236px]" data-test="today-bento">
    <!-- 下一站 -->
    <section ref="heroEl" class="ap-scene relative col-span-2 row-span-2 rounded-[22px] overflow-hidden"
      :class="{ 'ap-rest': !heroAwake, 'td-on': jumping }" :style="{ background: placeArt.bg, color: placeArt.ink }" :data-scene="scene" data-tour="today" data-test="today-next">
      <svg aria-hidden="true" viewBox="0 0 600 490" preserveAspectRatio="xMidYMax slice" class="absolute inset-x-0 bottom-0 w-full h-[calc(100%-18px)] pointer-events-none" v-html="hero"></svg>
      <button type="button" class="absolute left-[42%] top-[38%] w-[42%] h-[36%] rounded-3xl focus-visible:outline-3 focus-visible:outline-[#2E2C29]" aria-label="讓阿琵跳一下" data-test="today-jump" @click="jump"></button>
      <div class="absolute left-3.5 right-3.5 top-[11px] flex flex-col items-start text-[13px] leading-snug pointer-events-none">
        <template v-if="next">
          <span>下一站 {{ next.time }}</span>
          <h2 class="max-w-full text-[22px] lg:text-[26px] leading-tight font-black line-clamp-2">{{ next.title }}</h2>
          <span v-if="heroNote" class="max-w-full truncate" data-test="today-hero-note">{{ heroNote }}</span>
          <span class="mt-1 px-2.5 py-0.5 rounded-xl bg-[#FFFDF6] text-[#20303A] text-[15px] font-black tabular-nums" data-test="today-leave">{{ heroChip }}</span>
          <button v-for="e in withTickets" :key="e.id" type="button" class="mt-1.5 h-11 max-w-[70%] px-3.5 rounded-2xl bg-[#2E2C29] text-[#FFFDF6] text-[15px] font-black flex items-center gap-2 pointer-events-auto" data-test="today-ticket" @click="openTickets(e)">
            <font-awesome-icon icon="fa-solid fa-qrcode" class="text-[#F3D06B]" /><span class="truncate">{{ e === next ? '出示票券' : `${e.title}的票` }}</span>
          </button>
          <button v-if="nowNext.here && nowNext.current && canCheckIn" type="button" class="mt-1.5 h-9 max-w-[70%] px-3 rounded-xl border-2 border-[#20303A]/70 bg-[#FFFDF6]/85 text-[#20303A] text-[13px] font-bold truncate pointer-events-auto" data-test="today-left" @click="emit('leave', nowNext.current)">離開{{ nowNext.current.title }}了</button>
        </template>
        <template v-else>
          <span>{{ nowNext.current ? nowNext.here ? `${nowNext.here.a || ''} 到，今天最後一站` : '現在，今天最後一站' : day.events.length ? '今天的行程都走完了' : '今天沒有排行程' }}</span>
          <h2 class="max-w-full text-[22px] lg:text-[26px] leading-tight font-black line-clamp-2">{{ nowNext.current ? nowNext.current.title : tomorrowFirst ? `明天 ${tomorrowFirst.time}：${tomorrowFirst.title}` : '好好休息' }}</h2>
          <button v-for="e in withTickets" :key="e.id" type="button" class="mt-1.5 h-11 px-3.5 rounded-2xl bg-[#2E2C29] text-[#FFFDF6] text-[15px] font-black flex items-center gap-2 pointer-events-auto" data-test="today-ticket" @click="openTickets(e)">
            <font-awesome-icon icon="fa-solid fa-qrcode" class="text-[#F3D06B]" />出示票券
          </button>
        </template>
      </div>
      <div class="absolute inset-x-3 bottom-3 flex gap-2">
        <template v-if="next">
          <button type="button" class="h-12 px-3.5 rounded-2xl bg-[#2E2C29] text-[#FFFDF6] font-bold" data-test="today-how" @click="sheet = 'next'">怎麼去</button>
          <a :href="directionsUrl(next)" target="_blank" rel="noopener" class="h-12 rounded-2xl flex items-center justify-center gap-2" :class="canCheckIn ? 'px-3.5 bg-[#FFFDF6] text-[#20303A] font-bold' : 'flex-1 bg-[#E6B422] text-[#2E2C29] font-black'" data-test="today-navigate">
            <font-awesome-icon icon="fa-solid fa-diamond-turn-right" />導航
          </a>
        </template>
        <button v-if="target && canCheckIn" type="button" class="flex-1 min-w-0 h-12 rounded-2xl bg-[#E6B422] text-[#2E2C29] text-[17px] font-black" :class="near ? 'outline-3 outline-[#2E2C29]' : ''" :aria-label="`到${target.title}了`" data-test="today-arrive" @click="arrive">到了</button>
        <button v-else-if="nowNext.here && nowNext.current && canCheckIn && !next" type="button" class="flex-1 h-12 rounded-2xl bg-[#E6B422] text-[#2E2C29] font-black" data-test="today-left" @click="emit('leave', nowNext.current)">走了</button>
        <RouterLink v-if="!next" :to="{ path: '/', query: { day: String(dayIndex) } }" class="flex-1 h-12 rounded-2xl bg-[#2E2C29] text-[#FFFDF6] font-bold flex items-center justify-center" data-test="today-plan">看整天行程</RouterLink>
      </div>
    </section>

    <BentoTile :scene="sky.scene" :bg="sky.bg" :ink="sky.ink" label="今天天氣" :value="weather ? `${weather.min}°–${weather.max}°` : '還不知道'" :sub="weatherNote"
      data-test="today-weather" @click="sheet = 'weather'" />

    <BentoTile :scene="book" bg="#CBDDC9" ink="#1F3A2E" label="旅行手札" :value="journalHas ? (fresh ? '有新素材' : `第 ${dayIndex + 1} 天`) : '做一本'"
      :sub="journalHas ? (fresh ? `多了 ${fresh} 樣可以貼` : '打開繼續寫') : '貼照片、寫字、蓋章'" :badge="journalHas && fresh ? fresh : undefined" :on="journalHas && fresh > 0" to="/journal" data-test="today-journal" />

    <BentoTile v-if="hasTrain" class="col-span-2" long :scene="TD_TRAIN" bg="#2E3350" ink="#FFFDF6" label="回住宿的末班車" :value="day.lastTrain?.time || '還沒查'" :sub="trainNote"
      :on="!!day.lastTrain" data-test="today-train" @click="sheet = 'train'" />

    <BentoTile v-for="t in tail" :key="t.id" :class="t.span" v-bind="t.tile" :data-test="`today-${t.id}`" @click="t.act" />
  </div>

  <!-- 怎麼去 -->
  <TodaySheet :isOpen="sheet === 'next' && !!next" :title="next?.title || ''" data-test="sheet-next" @close="sheet = ''">
    <template v-if="next">
      <p class="text-sm text-[#55504A]">{{ departureTime(next) }} 出發，{{ next.time }} 到<template v-if="next.location">・{{ next.location }}</template></p>
      <p v-if="nowNext.current" class="mt-0.5 text-sm text-[#6E695F]">現在：{{ nowNext.current.title }}</p>
      <ol v-if="next.transports?.length" class="mt-3 flex flex-col" data-test="today-transports">
        <li v-for="(t, i) in next.transports" :key="i" class="flex items-center gap-3 py-2.5 border-b border-[#EDE6D3] last:border-0">
          <span class="w-9 h-9 rounded-full bg-[#F3ECDA] flex items-center justify-center shrink-0"><font-awesome-icon :icon="getTransportIcon(t.type)" class="text-sm" /></span>
          <span class="flex-1 min-w-0">
            <span class="block font-bold text-[15px]">{{ legTitle(t) }}</span>
            <span v-if="t.direction || t.platform" class="block text-[13px] text-[#6E695F]">{{ [t.direction && `往 ${t.direction}`, t.platform && `${t.platform} 號月台`].filter(Boolean).join('・') }}</span>
          </span>
          <span class="shrink-0 text-sm font-bold tabular-nums">{{ t.dep }}<template v-if="legArrival(t)">→{{ legArrival(t) }}</template></span>
        </li>
      </ol>
      <p v-else class="mt-3 text-sm text-[#6E695F]">這一站還沒填交通方式，可以按導航查。</p>
      <p v-if="photoTip" class="mt-3 text-[13px] text-[#6E695F]" data-test="today-photo-tip"><font-awesome-icon icon="fa-solid fa-camera" class="text-[11px]" /> 拍照：{{ photoTip }}</p>
      <div class="mt-4 flex gap-2">
        <RouterLink :to="{ path: '/', query: { day: String(dayIndex) } }" class="h-12 px-4 rounded-2xl bg-[#F3ECDA] font-bold flex items-center" data-test="today-plan">整天行程</RouterLink>
        <a :href="directionsUrl(next)" target="_blank" rel="noopener" class="flex-1 h-12 rounded-2xl bg-[#E6B422] text-[#2E2C29] font-black flex items-center justify-center gap-2"><font-awesome-icon icon="fa-solid fa-diamond-turn-right" />導航</a>
      </div>
    </template>
  </TodaySheet>

  <!-- 剛按了「到了」 -->
  <TodaySheet :isOpen="sheet === 'arrived' && !!arrived" :title="arrived ? `到${arrived.title}了` : ''" data-test="sheet-arrived" @close="sheet = ''">
    <template v-if="arrived && arrivedRec">
      <p class="text-[15px]"><b class="tabular-nums">{{ arrivedRec.a }}</b> 到<template v-if="arrivedLate !== null">，{{ arrivedLate ? `比計畫${lateText(arrivedLate)}` : '跟計畫一樣準' }}</template></p>
      <label class="mt-3 flex items-center gap-3 text-sm text-[#55504A]">早就到了？改時間
        <input type="time" :value="arrivedRec.a" class="h-11 px-3 rounded-xl border border-[#D8CFBA] bg-white text-base text-[#33312D]" data-test="arrived-time" @change="changeTime" />
      </label>
      <p v-if="gains" class="mt-3 rounded-2xl bg-[#E3EEE1] px-3.5 py-3 text-sm text-[#1F3A2E]" data-test="arrived-gains">手札多了可以貼的：{{ gains }}</p>
      <p v-if="demo" class="mt-3 text-[13px] text-[#6E695F]">現在是預覽，這筆不會存起來。</p>
      <div class="mt-4 flex gap-2">
        <button type="button" class="h-12 px-4 rounded-2xl bg-[#F3ECDA] font-bold" data-test="arrived-undo" @click="undo">按錯了，復原</button>
        <button type="button" class="flex-1 h-12 rounded-2xl bg-[#E6B422] font-black" data-test="arrived-ok" @click="sheet = ''">好</button>
      </div>
    </template>
  </TodaySheet>

  <!-- 逐小時天氣 -->
  <TodaySheet :isOpen="sheet === 'weather'" :title="weather ? `${weather.label}，${weather.min}°–${weather.max}°` : '還看不到今天的天氣'" data-test="sheet-weather" @close="sheet = ''">
    <template v-if="weather">
      <p v-if="rainAt !== null" class="text-sm font-bold text-[#23567F]">{{ rainAt }} 點左右可能下雨，記得帶傘</p>
      <div v-if="weather.hours.length" class="mt-2 grid grid-cols-6 gap-1 text-center" data-test="today-hourly">
        <div v-for="h in weather.hours" :key="h.hour" class="rounded-xl py-2" :class="h.rain !== null && h.rain >= 50 ? 'bg-[#DCEBF5]' : 'bg-[#F7F2E4]'">
          <div class="text-[11px] text-[#6E695F] tabular-nums">{{ h.hour }}:00</div>
          <font-awesome-icon :icon="h.icon" class="my-1 text-[#C99A12]" />
          <div class="text-sm font-bold tabular-nums">{{ h.temp }}°</div>
          <div v-if="h.rain !== null" class="text-[11px] text-[#23567F] tabular-nums">{{ h.rain }}%</div>
        </div>
      </div>
      <p class="mt-3 text-xs text-[#6E695F]">百分比是降雨機率，資料來自 Open-Meteo。</p>
    </template>
    <p v-else class="text-sm text-[#55504A]">只查得到 16 天內的預報，而且今天要有一站標了地圖位置。沒有網路時也看不到。</p>
  </TodaySheet>

  <!-- 回住宿的末班車：AI 查或自己填，旅途提醒會在末班前 40 分鐘通知 -->
  <TodaySheet :isOpen="sheet === 'train'" title="回住宿的末班車" data-test="sheet-train" @close="sheet = ''">
    <LastTrainCard :dayIndex="dayIndex" :stay="stay" :isoDate="isoDate" :place="store.destination.placeZh || place" :canEdit="store.canEditTrip" :aiAvailable="aiAvailable" />
  </TodaySheet>

  <!-- 今晚住哪 -->
  <TodaySheet :isOpen="sheet === 'stay' && !!stay" :title="stay?.title || ''" data-test="sheet-stay" @close="sheet = ''">
    <template v-if="stay">
      <p v-if="stay.location" class="text-[15px]"><font-awesome-icon icon="fa-solid fa-location-dot" class="text-xs text-[#6E695F]" /> {{ stay.location }}</p>
      <p v-if="stay.stayInfo?.checkIn" class="mt-1 text-[15px]">{{ stay.stayInfo.checkIn }} 入住</p>
      <p v-if="stay.stayInfo?.notes" class="mt-1 text-sm text-[#55504A] whitespace-pre-line">{{ stay.stayInfo.notes }}</p>
      <button v-if="ticketsOf(stay.id).length" type="button" class="mt-4 w-full h-12 rounded-2xl bg-[#2E2C29] text-[#FFFDF6] font-black flex items-center justify-center gap-2" data-test="today-stay-ticket" @click="openTickets(stay)"><font-awesome-icon icon="fa-solid fa-qrcode" class="text-[#F3D06B]" />出示訂房截圖</button>
      <a :href="directionsUrl(stay)" target="_blank" rel="noopener" class="mt-4 h-12 rounded-2xl bg-[#E6B422] text-[#2E2C29] font-black flex items-center justify-center gap-2" data-test="today-stay-navigate"><font-awesome-icon icon="fa-solid fa-diamond-turn-right" />導航回住宿</a>
    </template>
  </TodaySheet>

  <!-- 旅伴想去：改自己的票 -->
  <TodaySheet :isOpen="sheet === 'vote' && !!wish" :title="wish?.key || ''" data-test="sheet-vote" @close="sheet = ''">
    <template v-if="wish">
      <GuideVotes :pool-id="wish.id" />
      <RouterLink to="/guides" class="mt-4 h-12 rounded-2xl bg-[#F3ECDA] font-bold flex items-center justify-center" data-test="today-guides">到攻略看大家想去哪</RouterLink>
    </template>
  </TodaySheet>

  <ExpenseModal :isOpen="expenseOpen" :initialData="null" @close="expenseOpen = false" @save="saveExpense" />
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'
import type { Day, Event, Expense, Transport } from '../../stores/types'
import type { DayWeather } from '../../services/weather'
import { pushState } from '../../services/pushReminders'
import { ideaPool, poolIdOf, poolVisible, rankPool, setPick, tallyOf } from '../../services/ideaPool'
import { departureTime, directionsUrl, leaveText, nowMinutes } from '../../utils/today'
import { heroScene } from '../../utils/heroScene'
import { skyOf } from '../../utils/navAvatar'
import { hm, isHm, lateText, minutesLate, recorded, type ActualStops, type LiveNext } from '../../utils/actual'
import { getTransportIcon, getTransportTitle, legArrival } from '../../utils/transportDisplay'
import { parseTime } from '../../utils/time'
import { getDayLight, lightHint } from '../../utils/sunTimes'
import { openAiSnap, aiSnap } from '../../composables/useAiSnap'
import { openTickets } from '../../composables/useTickets'
import { ticketsOf } from '../../services/tickets'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { useJournalStatus } from '../../composables/useJournalStatus'
import { wearing } from '../../services/wardrobe'
import { useOnScreen } from '../../composables/useOnScreen'
import ExpenseModal from '../ExpenseModal.vue'
import GuideVotes from '../pool/GuideVotes.vue'
import BentoTile from './BentoTile.vue'
import LastTrainCard from './LastTrainCard.vue'
import TodaySheet from './TodaySheet.vue'
import { TD_BOOK, TD_CAMERA, TD_CLOUDY, TD_HERO, TD_ONSEN, TD_PALS, TD_PURSE, TD_RAINY, TD_SNOWY, TD_SUNNY, TD_TRAIN } from './art'
import { PLACE_SCENES } from './placeScenes'
import '../mascot/mascot.css'
import './bento.css'

const props = defineProps<{
  dayIndex: number
  day: Day
  isoDate: string
  now: Date
  nowNext: LiveNext
  weather: DayWeather | null
  stay: Event | null
  tomorrowFirst: Event | null
  place: string
  spend: { count: number; total: number }
  planned: number
  money: (n: number) => string
  /** 實際旅程的紀錄 */
  stops: ActualStops
  /** 能不能按「到了」（旅途中，或出發前的預覽） */
  canCheckIn: boolean
  /** 預覽：按了不會存 */
  demo: boolean
  /** 走到下一站附近了 */
  near: boolean
}>()
const emit = defineEmits<{ arrive: [e: Event, time: string]; leave: [e: Event]; undo: [e: Event] }>()

const store = useTripStore()
const notify = useNotificationStore()
const router = useRouter()
const aiAvailable = useAiAvailable()
const { has: journalHas, fresh } = useJournalStatus()
const sheet = ref<'' | 'next' | 'arrived' | 'weather' | 'train' | 'stay' | 'vote'>('')
// 換一天（預覽別天、跨日）就把打開的細節收起來，免得停在前一天的內容
watch(() => props.dayIndex, () => { sheet.value = '' })

// ---- 下一站 ----
// 大格的圖跟著要去的地方換：神社走鳥居、水族館看鯨鯊、海邊衝浪…
const scene = computed(() => heroScene(props.nowNext.next || props.nowNext.current, [...props.day.events].sort((a, b) => b.time.localeCompare(a.time))[0], nowMinutes(props.now)))
const placeArt = computed(() => scene.value === 'sea' ? { bg: '#CFE6EE', ink: '#20303A', art: TD_HERO } : PLACE_SCENES[scene.value])
// 阿琵在今天頁也戴衣櫃裡現在那頂帽子；戴斗笠時不用載入衣櫃的圖
const wearHat = shallowRef((s: string) => s)
watch(() => wearing.value.on.hat, async hat => {
  if (hat === 'bamboo') { wearHat.value = s => s; return }
  try {
    const { swapHat } = await import('../mascot/doll')
    if (wearing.value.on.hat === hat) wearHat.value = s => swapHat(s, hat)
  } catch (e) { console.warn('[today] 帽子載不到', e) }
}, { immediate: true })
const hero = computed(() => wearHat.value(placeArt.value.art))
const book = computed(() => wearHat.value(TD_BOOK))
const heroEl = ref<HTMLElement | null>(null)
const heroAwake = useOnScreen(heroEl)
const jumping = ref(false)
const timers: ReturnType<typeof setTimeout>[] = []
const jump = () => {
  if (jumping.value) return
  jumping.value = true
  timers.push(setTimeout(() => { jumping.value = false }, 1150))
}
onBeforeUnmount(() => timers.forEach(clearTimeout))
const next = computed(() => props.nowNext.next)
/** 放了票的下一站和現在這站：按了「到了」之後，還在門口的那一站也要打得開 */
const withTickets = computed(() => [props.nowNext.next, props.nowNext.current].filter((e): e is Event => !!e && ticketsOf(e.id).length > 0))
// 有路線名稱就用路線名稱（例如「特急 由布院之森 1 號」），比車次號好懂
const legTitle = (t: Transport) => (['public', 'express', 'ferry'].includes(t.type) && t.line) ? t.line : getTransportTitle(t)
const heroNote = computed(() => {
  const t = next.value?.transports?.[0]
  if (!t) return next.value?.location || ''
  return [legTitle(t), t.platform && `${t.platform} 號月台`].filter(Boolean).join('，')
})
// 拍照點子：下一站是景點時，依日出日落給一句光線建議
const photoTip = computed(() => {
  const e = next.value
  if (!e || e.category !== 'fun' || !e.lat || !e.lng || !props.isoDate) return ''
  const [y, m, d] = props.isoDate.split('-').map(Number)
  return lightHint(e.time, getDayLight(new Date(y, m - 1, d), e.lat, e.lng)).text
})

// ---- 到了 ----
/** 要記的那一站：下一站；最後一站時間過了還沒按，就是現在這一站 */
const target = computed(() => { const e = next.value || (props.nowNext.here ? null : props.nowNext.current); return e?.id ? e : null })
const heroChip = computed(() => {
  if (props.near && props.canCheckIn) return '你在附近，到了嗎？'
  const e = next.value, over = e ? minutesLate(e.time, hm(props.now)) : 0
  // 時間過了還沒按到了：告訴他晚多久，比「該出門了」有用
  return e && over >= 0 && parseTime(e.time) <= nowMinutes(props.now) ? (over ? `比計畫晚 ${over} 分了` : '現在該到了') : leaveText(props.nowNext.leaveInMinutes)
})
const arrivedId = ref('')
const arrived = computed(() => props.day.events.find(e => e.id && e.id === arrivedId.value) || null)
const arrivedRec = computed(() => { const r = props.stops[arrivedId.value]; return recorded(r) ? r : null })
const arrivedLate = computed(() => (arrivedRec.value?.a && arrivedRec.value.p ? minutesLate(arrivedRec.value.p, arrivedRec.value.a) : null))
const arrive = () => {
  const e = target.value
  if (!e) return
  arrivedId.value = e.id!
  emit('arrive', e, hm(props.now))
  jump()
  // 先讓阿琵翻完一圈，再出來講結果
  timers.push(setTimeout(() => { if (sheet.value === '' && arrivedRec.value) sheet.value = 'arrived' }, 900))
}
const changeTime = (ev: globalThis.Event) => { const v = (ev.target as HTMLInputElement).value; if (arrived.value && isHm(v)) emit('arrive', arrived.value, v) }
const undo = () => { if (arrived.value) emit('undo', arrived.value); sheet.value = '' }
/** 這一站在手札多出哪些東西（跟 utils/journal 的 materialsOf 一致） */
const gains = computed(() => {
  const e = arrived.value
  if (!e) return ''
  const stop = e.category !== 'flight' && e.category !== 'transport'
  return [stop && '地名', stop && '到站時間', e.transports?.some(t => ['flight', 'public', 'express', 'ferry'].includes(t.type)) && '車票', stop && e.lat != null && '走過的路線'].filter(Boolean).join('、')
})

// ---- 天氣 ----
const sky = computed(() => {
  const kind = props.weather && skyOf(props.weather)
  if (kind === 'snow') return { scene: TD_SNOWY, bg: '#A9C1D3', ink: '#1C2B38' }
  if (kind === 'rain') return { scene: TD_RAINY, bg: '#456B85', ink: '#FFFFFF' }
  if (kind === 'clear') return { scene: TD_SUNNY, bg: '#BFE0EC', ink: '#20303A' }
  return { scene: TD_CLOUDY, bg: '#BCD0DA', ink: '#20303A' }
})
const rainAt = computed(() => (props.weather?.hours || []).find(h => h.rain !== null && h.rain >= 50 && h.hour >= props.now.getHours() - 3)?.hour ?? null)
const weatherNote = computed(() => {
  const w = props.weather
  if (!w) return '點一下看原因'
  const wet = sky.value.scene === TD_RAINY
  return [w.label, w.rain !== null && (wet || w.rain >= 30) ? `${sky.value.scene === TD_SNOWY ? '機率' : '降雨'} ${w.rain}%` : '', wet ? '帶傘' : ''].filter(Boolean).join('，')
})

// ---- 末班車 ----
const hasTrain = computed(() => !!props.stay || !!props.day.lastTrain)
const trainNote = computed(() => {
  const lt = props.day.lastTrain
  if (!lt) return store.canEditTrip ? '點一下，先查好才不會趕不上' : '旅伴還沒填'
  if (pushState.enabled && pushState.prefs.lastTrain) {
    const [h, m] = lt.time.split(':').map(Number), t = (h * 60 + m - 40 + 1440) % 1440
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')} 會提醒你`
  }
  return [lt.line, lt.from && `${lt.from}上車`].filter(Boolean).join('，') || '點一下看細節'
})

// ---- 記帳 ----
const expenseOpen = ref(false)
const paid = ref(false)
const saveExpense = (data: Expense) => {
  store.addExpenseRecord(data)
  expenseOpen.value = false
  paid.value = true
  timers.push(setTimeout(() => { paid.value = false }, 1300))
}
const pay = () => {
  if (!store.canEditExpenses) return void router.push('/accounting')
  if (store.guardExpense()) expenseOpen.value = true
}
const spendNote = computed(() => {
  if (props.planned && props.spend.total > props.planned) return `比預估多 ${props.money(props.spend.total - props.planned)}`
  if (props.planned) return `預估 ${props.money(props.planned)}`
  return store.canEditExpenses ? '點一下記一筆' : '點一下看記帳'
})

// ---- AI 拍拍：要吃飯時拍菜單，其他時候拍收據 ----
const snapMenu = computed(() => !store.canEditExpenses || [next.value, props.nowNext.current].some(e => e?.category === 'food'))
const snap = () => {
  if (snapMenu.value) openAiSnap('menu')
  else if (store.guardExpense()) openAiSnap('receipt')
}

// ---- 旅伴想去、還沒排進行程的 ----
const wishes = computed(() => !poolVisible.value ? [] : rankPool(Object.entries(store.attractionGuides)
  .filter(([, g]) => g.status === 'want_to_go').map(([key, guide]) => ({ key, guide })))
  .map(({ key, guide }) => ({ key, id: poolIdOf(key, guide) })).filter(w => tallyOf(w.id).voters.length))
// 先給我還沒投的；投了之後排名會變，所以記住這一個，不要點完就換成別的
const wishId = ref('')
watch([wishes, () => ideaPool.tripId], ([list]) => {
  if (!list.some(w => w.id === wishId.value)) wishId.value = (list.find(w => !tallyOf(w.id).mine) || list[0])?.id || ''
}, { immediate: true })
const wish = computed(() => wishes.value.find(w => w.id === wishId.value) || null)
const vote = async () => {
  if (!wish.value) return
  if (tallyOf(wish.value.id).mine) { sheet.value = 'vote'; return }
  try {
    await setPick(wish.value.id, 'love')
  } catch (e) {
    console.error(e)
    notify.add('投票沒有存到，請稍後再試', 'error')
  }
}

// ---- 後半段的格子：看有哪些，把空位補滿 ----
type Tail = { id: string; tile: { scene: string; bg: string; ink: string; label: string; value: string; sub: string; on?: boolean; state?: string; badge?: string }; act: () => void }
const tail = computed(() => {
  const list: Tail[] = [{
    id: 'spend', act: pay,
    tile: { scene: TD_PURSE, bg: '#FBE3B0', ink: '#3D2E06', label: props.spend.count ? `今天花了 ${props.spend.count} 筆` : '今天花了', value: props.money(props.spend.total), sub: spendNote.value, on: paid.value, badge: store.canEditExpenses ? '+' : undefined },
  }]
  if (aiAvailable.value) list.push({
    id: 'snap', act: snap,
    tile: { scene: TD_CAMERA, bg: '#F0B8AC', ink: '#3A1F1B', label: 'AI 拍拍', value: snapMenu.value ? '拍菜單' : '拍收據', sub: snapMenu.value ? '看不懂就拍下來翻譯' : '拍下來幫你記帳', on: aiSnap.open },
  })
  if (wish.value) {
    const t = tallyOf(wish.value.id)
    list.push({
      id: 'vote', act: vote,
      tile: { scene: TD_PALS, bg: '#CFE0F2', ink: '#1E2E40', label: wish.value.key, value: `${t.voters.length} 人想去`, sub: t.mine ? '你也投了，點開可以改' : '點一下，我也想去', state: `td-n${Math.min(3, t.voters.length)}` },
    })
  }
  if (props.stay) list.push({
    id: 'stay', act: () => { sheet.value = 'stay' },
    tile: { scene: TD_ONSEN, bg: '#22304A', ink: '#FFFDF6', label: '今晚住', value: props.stay.title, sub: props.stay.stayInfo?.checkIn ? `${props.stay.stayInfo.checkIn} 入住` : '走累了，泡一下', on: sheet.value === 'stay' },
  })
  // 手機兩欄、平板四欄都不留空格：缺的格數由最後一格（缺兩格時是最後兩格）加寬補滿
  const n = list.length, odd = n % 2 === 1, gap = (4 - (n + (hasTrain.value ? 0 : 2)) % 4) % 4
  return list.map((t, i) => {
    const last = i === n - 1
    const phone = last && odd ? 'col-span-2' : ''
    const pad = gap === 2 && n >= 2 ? (i >= n - 2 ? 'sm:col-span-2' : '') : last && gap ? ['', 'sm:col-span-2', 'sm:col-span-3', 'sm:col-span-4'][gap] : phone ? 'sm:col-span-1' : ''
    return { ...t, span: `${phone} ${pad}` }
  })
})
</script>
