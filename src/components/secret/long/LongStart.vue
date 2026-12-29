<template>
  <!-- 長篇劇本殺：挑一本、誰演誰、玩幾天 -->
  <div class="lg full px-4 pt-2" data-test="long-start">
    <button type="button" class="min-h-12 pr-3 font-bold text-[#F2B91D]" data-test="long-back" @click="back"><font-awesome-icon icon="fa-solid fa-chevron-left" class="mr-1.5" />{{ id || asking ? '書架' : '離開' }}</button>
    <LongAsk v-if="asking" :from="first" :days="days" @close="asking = false" @added="added" />

    <div v-else-if="!id" class="flow" data-test="long-shelf">
      <h1>長篇劇本殺</h1>
      <p>整趟旅行玩同一本，三到六天。每人演一個角色，早上看自己的本子，晚上一起聊、回答檢查題，最後一晚說出真相。</p>
      <p class="m">一個人也能玩，沒人演的角色由程式演。跟每天的祕密行動分開，可以一起玩。</p>
      <div class="opts one">
        <button v-for="x in shelf" :key="x.key" type="button" class="!py-4" :data-test="`long-book-${x.key}`" @click="id = x.key"><b class="text-xl">{{ x.t }}</b><span v-if="x.played" class="era !inline-block !text-sm ml-2">玩過</span><small class="!text-[16px]">{{ x.d }}</small><small class="!mt-2 !text-[#F2B91D]">難度 {{ x.lv }}・{{ x.tag }}</small></button>
      </div>
      <button type="button" class="tg" data-test="long-ask-open" @click="asking = true">請 Claude 寫一本長篇</button>
    </div>

    <div v-else class="flow" data-test="long-setup">
      <p v-if="!book" class="gate">{{ error || '本子下載中…' }}</p>
      <template v-else>
        <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的封面 -->
        <div class="hero" v-html="longCover(book)"></div>
        <h1>{{ book.t }}</h1><p>{{ book.tag }}</p>
        <template v-if="places.length"><h3>六章會走過</h3><ol><li v-for="(c, i) in book.ch" :key="i">第{{ Z[i] }}章：{{ c.place || '哪裡都可以' }}</li></ol><p class="m">線索都在本子和文件裡，不用到現場找。沒去這些地方也能玩。</p></template>
        <p class="lv"><b>難度 {{ book.lv }}</b>隨便看看的隊伍，每 100 隊有 {{ book.lv }} 隊過不了關。</p>
        <template v-if="book.two"><h3>故事有兩個時間</h3><div class="grid gap-3 sm:grid-cols-2"><div class="sheet n"><span class="era n">現在</span><p>{{ book.two[0] }}</p></div><div class="sheet p"><span class="era">{{ book.ago }}</span><p>{{ book.two[1] }}</p></div></div><p class="m">每一頁上面都會寫是哪個時間，紙的顏色也不一樣。</p></template>
        <h3>怎麼算贏？</h3>
        <ul class="rule"><li>最後一晚有{{ N[book.finals.length] }}個大問題，全隊答對{{ N[book.end.need] }}題，就是好結局。</li><li>每走完一章，拿一張郵票。那一章的檢查題都對，郵票會蓋上「全對」。</li><li>六張都全對，拿精美版海報。不然是一般版海報。</li></ul>

        <h3 class="mt-3">玩幾天？</h3>
        <div class="opts four"><button v-for="n in [3, 4, 5, 6]" :key="n" type="button" :aria-pressed="days === n" :disabled="!fits(n)" :class="fits(n) ? '' : 'opacity-40'" :data-test="`long-days-${n}`" @click="days = n">{{ n }} 天</button></div>
        <p class="m">{{ ['', '', '', '每天兩章。', '前兩天各兩章，後兩天各一章。', '第一天兩章，後面每天一章。', '一天一章。'][days] }}{{ short ? '這趟剩下的天數不夠，回家後照樣打得開，也可以接著玩。' : '' }}</p>
        <template v-if="secret.kind !== 'demo' && starts.length > 1"><h3>哪一天開始？</h3><select v-model.number="first" aria-label="哪一天開始" data-test="long-first"><option v-for="i in starts" :key="i" :value="i">第 {{ i + 1 }} 天，{{ label(i) }}</option></select></template>

        <h3>誰演誰？</h3>
        <PhoneNeed v-if="real.length > 1" class="!text-[#2E2C29]" :kind="onePhone ? 'pass' : 'own'" :note="onePhone ? '換人時畫面會先遮住' : '本子有祕密，不要給別人看'" />
        <div v-for="(r, i) in book.roles" :key="r" class="who grid grid-cols-[56px_1fr] gap-3 items-center"><!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的角色 --><i v-html="longFace(book, i)"></i><label><b>{{ r }}</b><select :value="cast[i]" class="mt-1" :data-test="`long-cast-${i}`" @change="put(i, ($event.target as HTMLSelectElement).value)"><option value="">程式演</option><option v-for="p in people" :key="p.uid" :value="p.uid">{{ p.name }}</option></select></label></div>
        <button v-if="people.length > 1" type="button" class="tg" data-test="long-shuffle" @click="deal">重新抽角色</button>
        <p v-if="secret.kind === 'demo'" class="m">這是試玩：只有你一個人，其他角色由程式演。離開後不會留下紀錄。</p>
        <p v-else class="m">{{ people.length > 4 ? '超過四個人，可以兩個人一組演一個角色。' : '' }}角色都是固定的故事，誰演都可以。開始後不能換。{{ waitingJoin.length ? `${waitingJoin.join('、')}還沒回答要不要參加，回答之後才選得到。` : '' }}</p>
        <button type="button" class="go" :disabled="busy || !!problem" data-test="long-go" @click="go">{{ busy ? '準備中…' : '開始這一本' }}</button>
        <p v-if="problem" role="status">{{ problem }}</p>
        <button v-if="mine" type="button" class="lk" data-test="long-drop" @click="drop">{{ sure ? '真的要刪掉？再按一次' : '刪掉這一本' }}</button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import '@fontsource/lxgw-wenkai-tc/400.css'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { LONG_SHELF, bookOf, loadBook, longList, startLong } from '../../../services/longGame'
import { cityName, onePhone, secret, secretPeople, waitingJoin } from '../../../services/secret'
import { myLongs, removeScript } from '../../../services/scriptBooks'
import { useTripStore } from '../../../stores/trip'
import { CHAPTERS as Z, ROLES } from '../../../utils/longGame'
import { dayIsoDate, localIsoDate } from '../../../utils/today'
import type { LongId } from '../../../../shared/longBook'
import PhoneNeed from '../PhoneNeed.vue'
import { useAct } from '../useAct'
import LongAsk from './LongAsk.vue'
import { longCover, longFace } from './art'
import './long.css'

const props = defineProps<{ now: Date }>()
const emit = defineEmits<{ close: []; started: []; top: [] }>()
const N = '零一二三四五六', store = useTripStore(), { busy, run } = useAct(), error = ref('')

// ---- 書架 ----
const id = ref(''), asking = ref(false)
const shelf = computed(() => [
  ...myLongs.value.map(x => ({ key: x.id, t: x.book.t, d: x.book.tag, lv: x.book.lv, tag: 'Claude 寫的', played: longList.value.some(l => l.g.own === x.own) })),
  ...LONG_SHELF.map(x => ({ key: x.id as string, t: x.t, d: x.d, lv: x.lv, tag: x.tag, played: longList.value.some(l => l.g.id === x.id) })),
])
const mine = computed(() => myLongs.value.find(x => x.id === id.value)), city = computed(() => cityName(store.settings.destination?.city))
const pick = computed(() => ({ id: (mine.value ? 'w' : id.value) as LongId, city: city.value, ...(mine.value ? { own: mine.value.own } : {}) })), book = computed(() => id.value ? bookOf(pick.value) : undefined)
watch(id, v => { error.value = ''; sure.value = false; emit('top'); if (v) loadBook(pick.value).catch(e => { error.value = (e as Error).message }) })
watch(asking, () => emit('top'))
const back = () => { if (asking.value) asking.value = false; else if (id.value) id.value = ''; else emit('close') }
const added = (x: string) => { asking.value = false; id.value = x }
// 從聊天給的連結打開
const route = useRoute()
watch([shelf, () => route?.query.book], ([l, b], was) => { if (typeof b === 'string' && l.some(x => x.key === b) && !(was[0] || []).some(x => x.key === b)) id.value = b }, { immediate: true })
const places = computed(() => (book.value?.ch || []).filter(c => c.place))

// ---- 幾天、哪天開始 ----
const today = computed(() => localIsoDate(props.now)), starts = computed(() => store.days.map((_, i) => i).filter(i => secret.kind === 'demo' || dayIsoDate(store.startDate, i) >= today.value))
const first = ref(starts.value[0] ?? 0), left = computed(() => Math.max(0, store.days.length - first.value)), short = computed(() => left.value < 3)
const fits = (n: number) => n <= left.value || (short.value && n === 3)
const days = ref(Math.max(3, Math.min(6, left.value)))
watch(left, () => { if (!fits(days.value)) days.value = Math.max(3, Math.min(6, left.value)) })
const label = (i: number) => { const d = dayIsoDate(store.startDate, i); return `${+d.slice(5, 7)}/${+d.slice(8)}` }

// ---- 誰演誰 ----
const people = computed(() => secret.kind === 'demo' ? secretPeople.value.filter(p => p.uid === secret.uid) : secretPeople.value), cast = ref(['', '', '', '']), real = computed(() => cast.value.filter(Boolean))
function deal() {
  // 每人一支手機時，自己一定有角色
  const l = [...people.value].sort((a, b) => Number(b.uid === secret.uid) - Number(a.uid === secret.uid)).slice(0, 4).map(p => p.uid), seats: string[] = ROLES.map(i => l[i] || '')
  for (let i = 3; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]] }
  cast.value = seats
}
watch(() => people.value.map(p => p.uid).join(), deal, { immediate: true })
/** 一個人一個角色：選到別人的，就跟他換 */
const put = (i: number, u: string) => { const l = [...cast.value], at = u ? l.indexOf(u) : -1; if (at >= 0) l[at] = l[i]; l[i] = u; cast.value = l }
const problem = computed(() => !real.value.length ? '至少要有一個人演。' : !onePhone.value && !real.value.includes(secret.uid) ? '你自己也要演一個角色。' : secret.kind !== 'demo' && !starts.value.length ? '這趟已經結束了，下一趟再玩。' : store.isArchived ? '這趟已經封存，不能開新的一本。' : '')
const go = async () => { if (await run(() => startLong({ ...pick.value, cast: cast.value, days: days.value, start: secret.kind === 'demo' ? today.value : dayIsoDate(store.startDate, first.value) }))) emit('started') }
const sure = ref(false), drop = () => run(async () => { if (sure.value) { await removeScript(id.value); id.value = '' } else sure.value = true })
</script>
