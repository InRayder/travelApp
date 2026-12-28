<template>
  <!-- 晚上：每個人偷偷猜 -->
  <div class="flex flex-col gap-3" data-test="secret-vote">
    <PhoneNeed v-if="uid" :kind="onePhone ? 'pass' : 'own'" note="選的時候別讓旁邊的人看到" />
    <template v-if="uid && !ready">
      <h2 class="text-xl font-black">把手機交給{{ day.names[uid] }}</h2><div class="hold py-6"><i v-html="doll(day.players.indexOf(uid))"></i></div>
      <button type="button" class="btn" data-test="secret-vote-me" @click="ready = true">拿到了，開始選</button>
    </template>
    <template v-else-if="uid">
      <p v-if="!options.length" class="py-6">選項還在路上，等一下…</p>
      <template v-else>
        <template v-if="day.mode === 'spy'">
          <h2 class="text-xl font-black">誰是臥底？</h2><p class="text-[15px] text-[#6A645A]">臥底也要假裝選一下，才不會露餡。</p>
          <FacePick v-model="v.who" :people="players" :off="[uid]" :self="uid" label="誰是臥底" />
          <h3 class="font-black">臥底的任務是什麼？</h3>
          <div class="opt"><button v-for="o in options" :key="o[0]" type="button" :aria-pressed="v.task === o[0]" @click="v.task = o[0]">{{ o[1] }}</button></div>
        </template>
        <template v-else>
          <h2 class="text-xl font-black">{{ target ? `${target.name}今天的任務是？` : '' }}</h2><p class="text-[15px] text-[#6A645A]">{{ targets.indexOf(target!) + 1 }} / {{ targets.length }}，猜中一個得 1 顆星</p>
          <div v-if="target" class="hold"><i v-html="doll(target.look)"></i></div>
          <div v-if="target" class="opt"><button v-for="o in options" :key="o[0]" type="button" :aria-pressed="v.jobs[target.uid] === o[0]" data-test="secret-job" @click="v.jobs[target.uid] = o[0]">{{ o[1] }}</button></div>
          <div class="grid gap-2" :class="k ? 'grid-cols-2' : ''"><button v-if="k" type="button" class="btn line" @click="k--">上一個</button><button v-if="k < targets.length - 1" type="button" class="btn" :disabled="!target || !v.jobs[target.uid]" @click="k++">下一個人</button></div>
        </template>
        <section v-if="day.mode === 'spy' || k === targets.length - 1" class="box">
          <b>{{ day.mode === 'spy' ? '如果你是臥底，任務有做到嗎？' : '你自己的任務有做到嗎？' }}</b><p v-if="day.mode === 'spy'" class="text-[15px] text-[#6A645A]">每個人都要按，才看不出是誰。不是臥底就隨便選。</p>
          <div class="mt-2 opt grid-cols-2"><button type="button" class="!text-center" :aria-pressed="v.done === true" data-test="secret-done-yes" @click="v.done = true">有</button><button type="button" class="!text-center" :aria-pressed="v.done === false" @click="v.done = false">沒有</button></div>
        </section>
        <section v-if="clues.length" class="rounded-[18px] bg-[#FBF0CB] px-4 py-3"><h3 class="font-black">今天的線索</h3><p v-for="c in clues" :key="c">{{ c }}</p></section>
        <button v-if="day.mode === 'spy' || k === targets.length - 1" type="button" class="btn" :disabled="!full || busy" data-test="secret-vote-ok" @click="send">選好了</button>
      </template>
    </template>
    <template v-else>
      <h2 class="text-xl font-black">{{ left.length ? '你選好了' : '大家都選好了' }}</h2>
      <p v-if="left.length">還在等：{{ left.map(u => day.names[u]).join('、') }}</p><p v-else>把手機放在大家都看得到的地方。</p>
      <div class="hold py-4"><i v-html="doll(0)"></i></div>
      <button type="button" class="btn" :class="left.length ? 'line' : ''" :disabled="busy" data-test="secret-reveal" @click="run(() => revealDay(day.date))">{{ left.length ? '不等了，直接揭曉' : '揭曉' }}</button>
      <p v-if="left.length" class="text-[15px] text-[#6A645A]">有人先睡了也沒關係。明天早上六點後打開 App，會自動公布。</p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { boxOn, castVote, clueLines, onePhone, refreshDay, revealDay, secret } from '../../services/secret'
import { guessWho, type SecretDay } from '../../utils/secret'
import FacePick from './FacePick.vue'
import PhoneNeed from './PhoneNeed.vue'
import { doll } from './art'
import { playersOf } from './players'
import { useAct } from './useAct'

const props = defineProps<{ day: SecretDay }>()
const { busy, run } = useAct()
const players = computed(() => playersOf(props.day)), box = computed(() => boxOn(props.day.date))
const left = computed(() => props.day.players.filter(u => !props.day.voted.includes(u)))
/** 現在換誰選；一支手機輪流傳，每人一支就只有自己 */
const uid = computed(() => onePhone.value ? left.value[0] || '' : left.value.includes(secret.uid) ? secret.uid : '')
const ready = ref(!onePhone.value), k = ref(0)
const v = reactive<{ who: string; task: string; jobs: Record<string, string>; done?: boolean }>({ who: '', task: '', jobs: {}, done: undefined })
watch(uid, () => { ready.value = !onePhone.value; k.value = 0; Object.assign(v, { who: '', task: '', jobs: {}, done: undefined }) })
const hand = computed(() => box.value.hands[uid.value])
/** 自己的任務不放進選項 */
const options = computed(() => Object.entries(box.value.env.v || {}).filter(([s]) => props.day.mode === 'spy' || s !== hand.value?.slot).sort())
const targets = computed(() => guessWho(props.day, uid.value).map(u => players.value.find(p => p.uid === u)!)), target = computed(() => targets.value[k.value])
const clues = computed(() => [...new Set([...['0', '1'].flatMap(id => clueLines(props.day, id)), ...props.day.fakes])].sort((a, b) => props.day.mode === 'spy' ? a.localeCompare(b) : 0))
const full = computed(() => v.done !== undefined && (props.day.mode === 'spy' ? !!v.who && !!v.task : targets.value.every(t => v.jobs[t.uid])))
const send = () => run(() => castVote(props.day.date, uid.value, props.day.mode === 'spy' ? { who: v.who, task: v.task, done: !!v.done } : { jobs: { ...v.jobs }, done: !!v.done }))
if (!options.value.length) void refreshDay(props.day.date)
</script>
