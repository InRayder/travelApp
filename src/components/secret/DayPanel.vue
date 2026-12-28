<template>
  <!-- 白天：任務、超能力都蓋著，線索和突發事件大家都看得到 -->
  <div class="flex flex-col gap-3" data-test="secret-day">
    <div v-if="due.length" class="night rounded-[18px] px-4 py-3 flex items-center gap-3"><i class="w-9" v-html="SEALED"></i><b class="flex-1">有{{ due.length > 1 ? ` ${due.length} 封` : '' }}信到了</b><button type="button" class="btn !w-auto" :disabled="busy" data-test="secret-open-due" @click="run(() => openLetters(day.date, due.map(l => l.id)))">打開</button></div>
    <div v-else-if="unread.length" class="night rounded-[18px] px-4 py-3 flex items-center gap-3"><i class="w-9" v-html="SEALED"></i><b class="flex-1">有還沒看的信</b><button type="button" class="btn !w-auto" data-test="secret-read" @click="Object.assign(letterBox, { date: day.date, queue: unread })">看信</button></div>

    <h2 class="text-xl font-black">{{ dayTitle(day) }}</h2>
    <p class="border-l-[3px] border-[#A5312A] pl-3 leading-relaxed">{{ beat }}</p>

    <template v-if="tasks">
      <template v-if="onePhone">
        <PhoneNeed kind="pass" note="選自己，看完蓋起來再傳" />
        <FacePick v-model="who" :people="players" label="換誰看" />
      </template>
      <LongPress class="w-full min-h-[56px] rounded-[18px] bg-[#2E2C29] text-white px-4 flex items-center text-left" data-test="secret-task-open" @open="sheet = 'task'"><b class="flex-1">{{ onePhone ? `${day.names[who]}的任務` : '我的任務' }}</b>按久一點打開</LongPress>
      <LongPress class="w-full min-h-[56px] rounded-[18px] bg-[#EFE3F5] px-4 flex items-center text-left" data-test="secret-power-open" @open="sheet = 'power'"><b class="flex-1 text-[#6A3F85]">超能力</b>{{ hasCard ? '選好了，蓋著' : '今天還沒選' }}</LongPress>
      <p v-if="ate" class="rounded-[18px] bg-[#DDEBD9] px-4 py-3"><b>餐桌諜對諜</b>：打開「我的任務」，最下面有這一餐要偷偷騙別人做的動作。</p>
    </template>
    <template v-else>
      <MineEntry :day="day" :ate="ate" />
      <p v-if="ate && hasPower(day)" class="rounded-[18px] bg-[#DDEBD9] px-4 py-3"><b>餐桌諜對諜</b>：打開「我的身分」，最下面有這一餐要偷偷騙別人做的動作。</p>
      <PinDay v-if="day.mode === 'pin'" :day="day" />
      <BombKit v-if="day.mode === 'bomb'" :day="day" />
      <SecretBet v-if="hasBoard(day)" :day="day" />
      <button v-if="hasBoard(day)"  type="button" class="w-full min-h-[60px] rounded-[18px] bg-[#FBF0CB] px-4 flex items-center gap-3 text-left" data-test="secret-to-board" @click="emit('board')"><span class="flex-1"><b class="block">{{ day.mode === 'script' ? '案件板' : '案件簿' }}</b><small>{{ day.mode === 'script' ? scriptOf(day).crime ? '公用文件和問出來的事' : '公用文件和大家貼出來的句子' : '證人的話，和你保管的證物' }}</small></span><em v-if="fresh" class="nw">新</em><font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs" /></button>
    </template>

    <section v-if="event" class="rounded-[18px] bg-[#F6DCD6] px-4 py-3" data-test="secret-event">
      <h3 class="font-black">突發事件：{{ event.n }}</h3><p>{{ fillN(event.t, day.players.length) }}</p>
      <template v-if="!day.ev">
        <p class="mt-1 text-[15px] text-[#6A645A]">{{ fillN(event.q, day.players.length) }}</p>
        <div class="mt-2 grid gap-2" :class="event.who ? 'grid-cols-3' : 'grid-cols-2'">
          <template v-if="event.who"><button v-for="p in players" :key="p.uid" type="button" class="btn line !px-1 truncate" :disabled="busy" @click="run(() => setEvent(day.date, p.uid))">{{ p.name }}</button></template>
          <template v-else><button type="button" class="btn line" :disabled="busy" @click="run(() => setEvent(day.date, 'yes'))">有</button><button type="button" class="btn line" :disabled="busy" @click="run(() => setEvent(day.date, 'no'))">沒有</button></template>
        </div>
      </template>
      <p v-else class="mt-1 text-[15px]">{{ day.ev === 'yes' ? '全隊每人加 1 顆星。' : day.ev === 'no' ? '沒關係，沒有扣星。' : `${day.names[day.ev]}中了，其他人各加 1 顆星。` }}<button type="button" class="ml-2 underline min-h-8" :disabled="busy" @click="run(() => setEvent(day.date, ''))">改</button></p>
    </section>

    <section v-if="clues.length" class="rounded-[18px] bg-[#FBF0CB] px-4 py-3" data-test="secret-clues"><h3 class="font-black">目前的線索</h3><p v-for="c in clues" :key="c">{{ c }}</p></section>

    <section class="box">
      <div class="flex items-center gap-2"><p class="flex-1"><small class="block text-[13px] text-[#A5312A]">全隊目標，做到每人 1 顆星</small>{{ GOALS[day.goal] }}</p>
        <button type="button" role="switch" :aria-checked="day.goalOk" class="shrink-0 min-h-11 px-3.5 rounded-xl font-bold" :class="day.goalOk ? 'bg-[#3F6B57] text-white' : 'bg-[#F3ECDA]'" :disabled="busy" @click="run(() => setGoalOk(day.date, !day.goalOk))">{{ day.goalOk ? '做到了' : '還沒' }}</button></div>
    </section>
    <button type="button" class="btn line" data-test="secret-games" @click="emit('games')">等車、排隊時玩一個</button>

    <details class="box" :open="demo"><summary class="min-h-8 font-bold cursor-pointer">{{ waits.length ? `還有 ${waits.length} 封信沒打開` : '今天的信都打開了' }}</summary>
      <ul class="mt-1"><li v-for="l in waits" :key="l.id" class="py-1.5">第 {{ letterNo(day, l.id) }} 封：{{ whenOf(l) }}</li></ul>
      <button v-if="waits.length" type="button" class="btn line mt-2" :disabled="busy" data-test="secret-open-next" @click="run(() => openLetters(day.date, [waits[0].id]))">{{ demo ? '假裝到了下一站，打開' : '不等了，現在打開下一封' }}</button>
    </details>
    <button v-if="night" type="button" class="btn ink" :disabled="busy" data-test="secret-night" @click="run(() => startNight(day.date))">{{ demo && waits.length ? '直接跳到晚上' : day.mode === 'bomb' ? '開始拆彈' : '開始今晚結算' }}</button>
    <p v-else class="text-[15px] text-[#6A645A]">晚上八點，或最後一站按「到了」之後，就能在這裡結算。</p>

    <TaskSheet v-if="sheet === 'task'" :day="day" :uid="who" :ate="ate" @close="sheet = ''" />
    <PowerSheet v-if="sheet === 'power'" :day="day" :uid="who" @close="sheet = ''" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { EVENTS, GOALS } from '../../data/secretTasks'
import { actual } from '../../services/actual'
import { boxOn, clueLines, inCity, isSeen, letterBox, onePhone, openLetters, secret, setEvent, setGoalOk, startNight, stopsOn } from '../../services/secret'
import { localIsoDate } from '../../utils/today'
import { canSettle, dayTitle, dueLetters, fillN, hasBoard, hasPower, hasTasks, letterNo, type Letter, type SecretDay } from '../../utils/secret'
import { scriptOf } from '../../utils/secretScript'
import BombKit from './BombKit.vue'
import FacePick from './FacePick.vue'
import LongPress from './LongPress.vue'
import MineEntry from './MineEntry.vue'
import PhoneNeed from './PhoneNeed.vue'
import PinDay from './PinDay.vue'
import PowerSheet from './PowerSheet.vue'
import SecretBet from './SecretBet.vue'
import TaskSheet from './TaskSheet.vue'
import { SEALED } from './art'
import { storyFor } from './films'
import { playersOf } from './players'
import { useAct } from './useAct'

const props = defineProps<{ day: SecretDay; now: Date; /** 案件板有新東西 */ fresh?: boolean }>()
const emit = defineEmits<{ games: []; board: [] }>()
const { busy, run } = useAct()
/** 其他玩法沒有任務，換成身分、說明書、本子 */
const tasks = computed(() => hasTasks(props.day))
const demo = computed(() => secret.kind === 'demo')
const players = computed(() => playersOf(props.day))
const who = ref(onePhone.value ? props.day.players[0] : secret.uid), sheet = ref<'' | 'task' | 'power'>('')
const stops = computed(() => stopsOn(props.day.date))
const been = (id: string) => actual.stops[id]?.s === 'visited'
/** 到時間的信，或已經去過的站（離線時按的「到了」） */
const due = computed(() => {
  if (demo.value) return []
  const last = [...stops.value].reverse().find(s => been(s.id))?.id
  return dueLetters(props.day, stops.value.map(s => s.id), { now: props.now, ...(last ? { arrived: last } : {}) })
})
const unread = computed(() => props.day.letters.map(l => l.id).filter(id => props.day.shown.includes(id) && !isSeen(props.day.date, id)))
const waits = computed(() => props.day.letters.filter(l => !props.day.shown.includes(l.id)))
const whenOf = (l: Letter) => { const s = stops.value.find(x => x.id === l.stop); return s ? `到了「${s.title}」打開` : `${l.t || '20:00'} 打開` }
const event = computed(() => { const l = props.day.letters.find(x => x.k === 'event'); return l && props.day.shown.includes(l.id) ? EVENTS[l.ev!] : undefined })
/** 假線索混在裡面，排在哪裡看不出來 */
const clues = computed(() => !tasks.value ? [] : [...new Set([...['0', '1'].filter(id => props.day.shown.includes(id)).flatMap(id => clueLines(props.day, id)), ...props.day.fakes])].sort((a, b) => props.day.mode === 'spy' ? a.localeCompare(b) : 0))
const beat = computed(() => inCity(fillN(storyFor(props.day).brief.bt[Math.min(4, props.day.shown.filter(x => x !== 'v' && (!hasBoard(props.day) || x !== 'g')).length)], props.day.players.length)))
const hasCard = computed(() => !!boxOn(props.day.date).cards[who.value])
const ate = computed(() => demo.value || props.now.getHours() >= 11)
const night = computed(() => demo.value || canSettle(props.day, stops.value.map(s => s.id), been, localIsoDate(props.now), props.now))
</script>
