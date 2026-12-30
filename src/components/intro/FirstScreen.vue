<template>
  <!-- 第一次打開看到的：窗外飛機一直起飛降落，三件事直接在範例行程上試 -->
  <div class="fs" data-test="first-screen">
    <div class="fs-top">
      <div class="fs-rope"></div>
      <canvas :key="rows" ref="board" class="fs-board" role="img" aria-label="出發航班表"></canvas>
    </div>
    <div ref="txt" class="fs-txt">
      <h1>{{ watched ? '換你了，先試哪一個？' : '旅途中，打開就知道' }}</h1>
      <p class="fs-sub">{{ watched ? '用九州 6 天的範例，隨便點都沒關係' : '先用九州 6 天的範例試試看' }}</p>
      <button v-for="c in CHOICES" :key="c.id" type="button" class="fs-row" :disabled="busy" :data-test="`first-${c.id}`" @click="emit('go', c.id)">
        <span :style="{ background: c.bg }" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" v-html="c.icon"></svg></span>
        <span class="fs-name"><b>{{ c.name }}</b><small>{{ c.note }}</small></span>
        <span v-if="firstRun.tried.includes(c.id)" class="fs-tried">試過了</span>
      </button>
      <div class="fs-mains">
        <button type="button" class="fs-main is-light" :disabled="busy" data-test="first-look" @click="emit('go', 'look')">逛範例行程</button>
        <button type="button" class="fs-main" :disabled="busy" data-test="first-plan" @click="emit('go', 'plan')">排我的行程</button>
      </div>
      <div class="fs-links">
        <button type="button" :disabled="busy" data-test="first-film" @click="emit('film')">{{ watched ? '再看一次影片' : `先看影片，${TOTAL} 秒` }}</button>
        <button v-if="mine" type="button" :disabled="busy" data-test="first-mine" @click="backToMine">回我的行程</button>
        <button v-else-if="auth.configured" type="button" :disabled="busy" data-test="first-have" @click="have = true">已經有行程了</button>
      </div>
    </div>
    <svg ref="art" class="fs-art" viewBox="0 0 400 264" :preserveAspectRatio="`xMidYMax ${side ? 'meet' : 'slice'}`" aria-hidden="true" v-html="scene"></svg>
    <HaveTrip v-if="have" @close="have = false" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import { useTripStore } from '../../stores/trip'
import { useTripListStore } from '../../stores/tripList'
import { firstRun, type FirstChoice } from '../../services/firstRun'
import { BOARD_TEXT, STILL_AT, airportArt, makeBoard, makeSky } from './airport'
import HaveTrip from './HaveTrip.vue'
import { TOTAL } from './scenes'
import './first.css'

const props = defineProps<{ still: boolean; busy?: boolean; /** 剛看完影片 */ watched?: boolean }>()
const emit = defineEmits<{ go: [to: FirstChoice]; film: [] }>()

const CHOICES: { id: FirstChoice; name: string; note: string; bg: string; icon: string }[] = [
  { id: 'today', name: '看今天', note: '下一站、怎麼去、末班車', bg: '#E6B422', icon: '<circle cx="12" cy="12" r="4.6" fill="currentColor"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' },
  { id: 'expense', name: '記一筆', note: '誰付的先記，回家再算', bg: '#4B7BA6', icon: '<path d="M5 3l2 1.5L9.3 3 12 4.5 14.7 3 17 4.5 19 3v18l-2-1.5-2.3 1.5-2.7-1.5L9.3 21 7 19.5 5 21z" fill="currentColor"/><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" stroke="#4B7BA6" stroke-width="1.7" stroke-linecap="round"/>' },
  { id: 'play', name: '一起玩', note: '找出藏在旅伴裡的臥底', bg: '#D64045', icon: '<path d="M3 6h18v12H3z" fill="currentColor"/><path d="M3.5 6.5L12 13l8.5-6.5" stroke="#D64045" stroke-width="1.7"/><circle cx="12" cy="13.5" r="3" fill="#E6B422"/>' },
]

const auth = useAuthStore(), have = ref(false)
const list = useTripListStore(), store = useTripStore(), router = useRouter()
/** 已經有自己的行程、又回來看：最近更新的那一趟 */
const mine = computed(() => list.trips.filter(t => !t.example && !t.archivedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0])
async function backToMine() {
  list.setActiveTrip(mine.value.id)
  store.loadData(mine.value.id)
  await router.push('/').catch(() => {})
  store.completeOnboarding()
}
const scene = airportArt()
const board = ref<HTMLCanvasElement | null>(null), art = ref<SVGSVGElement | null>(null), txt = ref<HTMLElement | null>(null)
const rowsNow = () => window.innerHeight < 700 ? 2 : 4
const rows = ref(rowsNow())
/** 橫的：機場在左邊整個看得到，上面留給牆壁和班表 */
const sideNow = () => window.innerWidth >= window.innerHeight, side = ref(sideNow())
let raf = 0, start = 0, gone = false
let sky = (_t: number) => {}, flaps = (_t: number) => {}
const draw = (t: number) => { sky(t); flaps(t) }
const frame = (now: number) => { start ||= now; draw((now - start) / 1000); raf = requestAnimationFrame(frame) }

/** 直的畫面：按鈕底下剩多高，窗戶就多高（CSS 算不到） */
async function fit() {
  side.value = sideNow()
  if (rows.value !== rowsNow()) { rows.value = rowsNow(); await nextTick() }
  if (gone || !board.value || !txt.value || !art.value) return
  flaps = makeBoard(board.value, rows.value)
  art.value.style.setProperty('--top', `${txt.value.offsetTop + txt.value.offsetHeight - 1}px`)
  if (props.still) draw(STILL_AT)
}

onMounted(async () => {
  sky = makeSky(art.value!)
  void fit()
  draw(STILL_AT)
  window.addEventListener('resize', fit)
  // 字型慢慢載，不等它；載好再量一次
  await Promise.race([document.fonts?.load('20px Huninn', BOARD_TEXT + '旅途中'), new Promise(r => setTimeout(r, 2500))]).catch(() => {})
  if (gone) return
  await fit()
  if (!props.still) raf = requestAnimationFrame(frame)
})
onBeforeUnmount(() => { gone = true; cancelAnimationFrame(raf); window.removeEventListener('resize', fit) })
</script>
