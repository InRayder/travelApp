<template>
  <!-- 拆彈小隊的晚上：三關，每關換人動手。動手的那支手機是炸彈，其他人的手機是說明書 -->
  <div class="flex flex-col gap-3" data-test="bomb-night">
    <template v-if="!b.w">
      <PhoneNeed :kind="solo ? 'pass' : 'own'" :note="solo ? '先輪流看說明書，再交給動手的人' : '大家坐在一起，只能用說的'" />
      <h2 class="text-xl font-black">第{{ '一二三'[b.s] }}關：{{ ['照順序剪四條線', '轉到對的密碼', '按下大按鈕'][b.s] }}</h2>
      <p v-if="!key" class="py-6">炸彈還在路上，等一下…</p>

      <template v-else-if="!b.r">
        <p class="leading-relaxed">{{ b.s ? '拆掉一關了，時間先停著。' : `三關共用 ${bombTime(day)} 秒，全部只能失誤 ${allowed(day)} 次。每個人念自己那一頁，一起推答案。` }}這一關<b>{{ demo ? '你' : day.names[op] }}動手</b>{{ clock ? `，${day.names[clock]}看時間和失誤次數` : '' }}。</p>
        <BombKit v-if="!b.s" :day="day" />
        <template v-if="pass"><h3 class="font-black">輪流看，記起來</h3><div class="grid gap-2"><HoldPeek v-for="u in day.players" :key="u" :label="`${day.names[u]}的說明書`" :data-test="`peek-${u}`"><PageText :day="day" :uid="u" :s="b.s" /></HoldPeek></div></template>
        <HoldPeek v-else :label="demo ? '你的說明書' : '我的說明書'"><PageText :day="day" :uid="secret.uid" :s="b.s" /></HoldPeek>
        <template v-if="mine"><p v-if="pass" class="font-bold">都記好了，就把手機交給{{ day.names[op] }}。</p><button type="button" class="btn" :disabled="busy" data-test="bomb-start" @click="start">{{ b.s ? '繼續倒數' : '開始倒數' }}</button></template>
        <template v-else><p class="rounded-2xl bg-[#FBF0CB] px-4 py-3">等{{ day.names[op] }}按開始。</p><button type="button" class="btn line" data-test="bomb-take" @click="took = b.s">他的手機不在旁邊，用我的動手</button></template>
        <button v-if="!b.s" type="button" class="min-h-11 underline text-[15px]" :disabled="busy" data-test="bomb-skip" @click="run(() => revealDay(day.date))">今天不拆了，直接看答案</button>
      </template>

      <template v-else-if="mine">
        <BombBox :key="b.s" :day="day" :b="b" :k="key" :secs="secs" :msg="msg" :hide-clock="!!clock && !solo" @clear="ok" @slip="oops" />
        <div v-if="demo" class="chat" data-test="bomb-voices"><p v-for="u in day.players.filter(x => x !== secret.uid)" :key="u" class="it"><b>{{ day.names[u] }}</b>：{{ (hand(u).lie?.[b.s] || hand(u).pg?.[b.s] || '').replace('\n', '') || '我這頁是空的。' }}</p></div>
        <HoldPeek v-if="!pass && reads" label="你的說明書"><PageText :day="day" :uid="secret.uid" :s="b.s" /></HoldPeek>
      </template>
      <template v-else>
        <div v-if="!clock || clock === secret.uid" class="tnt"><b class="clock" :class="{ hot: secs < 21 }" role="timer">{{ secs }}</b><small class="note">失誤 {{ b.m }} 次，最多 {{ allowed(day) }} 次</small></div>
        <p v-else class="rounded-2xl bg-[#FBF0CB] px-4 py-3">時間由{{ day.names[clock] }}報給大家聽。</p>
        <HoldPeek label="我的說明書" hint="按住看，念給大家聽"><PageText :day="day" :uid="secret.uid" :s="b.s" /></HoldPeek>
        <button v-if="raw < -8" type="button" class="btn line" :disabled="busy" @click="run(() => setBoom(day.date, blown(b)))">時間到了，看結果</button>
      </template>
    </template>

    <template v-else>
      <template v-if="uid">
        <PhoneNeed :kind="onePhone ? 'pass' : 'own'" note="選的時候別讓旁邊的人看到" />
        <template v-if="!ready"><h2 class="text-xl font-black">{{ b.w === 'y' ? `拆掉了，還剩 ${b.l} 秒！` : '砰！彩帶噴了滿桌' }}</h2><p>把手機交給{{ day.names[uid] }}，回答一題。</p><div class="hold py-4"><i v-html="doll(day.players.indexOf(uid))"></i></div><button type="button" class="btn" data-test="bomb-me" @click="ready = true">拿到了</button></template>
        <template v-else>
          <p v-if="!onePhone" class="font-black text-lg">{{ b.w === 'y' ? `拆掉了，還剩 ${b.l} 秒！` : '砰！彩帶噴了滿桌' }}</p>
          <h2 class="text-xl font-black">剛剛有人怪怪的嗎？</h2><p class="text-[15px] text-[#6A645A]">偷偷選，猜中得 2 顆星。</p>
          <FacePick v-model="who" :people="players.filter(p => p.uid !== uid)" label="誰怪怪的" />
          <div class="opt"><button type="button" class="!text-center" :aria-pressed="who === ''" data-test="bomb-fine" @click="who = ''">大家都很正常</button></div>
          <button type="button" class="btn" :disabled="who === undefined || busy" data-test="bomb-vote" @click="run(() => castVote(day.date, uid, { who: who! }))">選好了</button>
        </template>
      </template>
      <template v-else>
        <h2 class="text-xl font-black">{{ b.w === 'y' ? `拆掉了，還剩 ${b.l} 秒！` : '砰！彩帶噴了滿桌' }}</h2>
        <div class="hold" v-html="b.w === 'y' ? BOMB : BOOM"></div>
        <p v-if="left.length">還在等：{{ left.map(u => day.names[u]).join('、') }}</p><p v-else>把手機放在大家都看得到的地方。</p>
        <button type="button" class="btn" :class="left.length ? 'line' : ''" :disabled="busy" data-test="secret-reveal" @click="run(() => revealDay(day.date))">{{ left.length ? '不等了，直接看答案' : '看答案' }}</button>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { boxOn, castVote, onePhone, refreshDay, revealDay, secret, setBoom } from '../../services/secret'
import { voters, type SecretDay } from '../../utils/secret'
import { allowed, blown, bombTime, boomOf, cleared, clockOf, leftAt, lit, opOf, readKey, readers, slipped, type Boom } from '../../utils/secretBomb'
import BombBox from './BombBox.vue'
import BombKit from './BombKit.vue'
import FacePick from './FacePick.vue'
import HoldPeek from './HoldPeek.vue'
import PageText from './PageText.vue'
import PhoneNeed from './PhoneNeed.vue'
import { BOMB, BOOM, doll } from './art'
import { playersOf } from './players'
import { beep } from './sound'
import { useAct } from './useAct'

const props = defineProps<{ day: SecretDay }>()
const { busy, run } = useAct()
const demo = computed(() => secret.kind === 'demo'), pass = computed(() => onePhone.value), solo = computed(() => onePhone.value || demo.value)
/** 動手的手機先走一步，不等雲端回來，手感才不會慢 */
const ahead = ref<Boom | null>(null)
const b = computed(() => { const d = boomOf(props.day), a = ahead.value; return a && !d.w && (a.s > d.s || (a.s === d.s && (a.m > d.m || (!!a.r && !d.r)))) ? a : d })
const key = computed(() => readKey(boxOn(props.day.date).env.v)), hand = (u: string) => boxOn(props.day.date).hands[u] || {}
const op = computed(() => opOf(props.day.players, b.value.s)), clock = computed(() => clockOf(props.day.players, b.value.s)), took = ref(-1)
const mine = computed(() => solo.value || op.value === secret.uid || took.value === b.value.s), reads = computed(() => demo.value || readers(props.day.players, b.value.s).includes(secret.uid))
const now = ref(Date.now()), raw = computed(() => leftAt(b.value, now.value)), secs = computed(() => Math.max(0, Math.ceil(raw.value))), msg = ref('')
const put = (next: Boom) => { ahead.value = next; return setBoom(props.day.date, next).catch(e => { ahead.value = null; throw e }) }
const start = () => run(() => { msg.value = ''; now.value = Date.now(); return put(lit(b.value, now.value)) })
/** 倒數的時候不擋按鈕：失敗了下一次再存 */
const push = (next: Boom) => { void put(next).catch(() => run(() => put(next))) }
const ok = () => { msg.value = ''; beep(784, .1); window.setTimeout(() => beep(1046, .25), 110); push(cleared(b.value, Date.now())) }
const oops = (why: string) => { if (!why) { msg.value = '按太短了，要按住。'; return } msg.value = why; beep(160, .3); push(slipped(props.day, b.value)) }
let last = 0
const timer = window.setInterval(() => {
  now.value = Date.now()
  if (!b.value.r || b.value.w || !mine.value) return
  if (secs.value !== last && secs.value < 11) beep(880, .05)
  last = secs.value
  if (raw.value <= 0) { beep(110, .6); push(blown(b.value)) }
}, 100)
onBeforeUnmount(() => clearInterval(timer))
if (!key.value) void refreshDay(props.day.date)

const players = computed(() => playersOf(props.day)), left = computed(() => voters(props.day).filter(u => !props.day.voted.includes(u)))
const uid = computed(() => onePhone.value ? left.value[0] || '' : left.value.includes(secret.uid) ? secret.uid : '')
const ready = ref(!onePhone.value), who = ref<string>()
watch(uid, () => { ready.value = !onePhone.value; who.value = undefined })
</script>
