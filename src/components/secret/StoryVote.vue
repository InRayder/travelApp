<template>
  <!-- 晚上：先開會，再各自作答。兩天的劇本第一天只答檢查點 -->
  <div class="flex flex-col gap-3" data-test="story-vote">
    <PhoneNeed v-if="uid" :kind="onePhone ? 'pass' : 'own'" note="開會一起看，作答時別讓旁邊的人看到" />
    <h2 class="text-xl font-black">{{ night ? '今晚的檢查點' : '說出真相' }}</h2>
    <template v-if="uid">
      <p class="leading-relaxed">{{ night ? `先開會十分鐘，再各自回答${CN(list.length)}題。都是今天的線索就答得出來的事，答對一題 1 顆星。真相明天再猜。` : day.mode === 'case' ? '先開會三分鐘，再各自作答。' : `${day.from ? '路上撿到的本子，已經全部攤在「公用文件」裡。' : ''}先開會十分鐘，一起把案件板和文件對過一次。${scriptOf(day).crime ? '沒拿去問的東西，也都攤在案件板了。' : scriptOf(day).bad === undefined ? '不一定有人做壞事。' : ''}` }}</p>
      <p v-if="day.mode === 'case'" class="rounded-2xl bg-[#F3ECDA] px-4 py-2"><b class="text-[#A5312A]">開會規則：</b>{{ caseOf(day).rule }}</p>
      <div class="grid gap-1.5">
        <HowToWin :day="day" />
        <details v-if="!onePhone || !day.voted.length" class="fold"><summary>{{ day.mode === 'script' ? '本子、文件、案件板' : '證詞、證物' }}</summary><CaseBoard class="pt-2" :day="day" /></details>
        <details class="fold"><summary>我的筆記</summary><SecretNotes class="pt-2" :day="day" /></details>
      </div>
      <template v-if="!ready">
        <h3 class="mt-2 text-xl font-black">開完會，把手機交給{{ day.names[uid] }}</h3><div class="hold py-4"><i v-html="doll(day.players.indexOf(uid))"></i></div>
        <button type="button" class="btn" data-test="story-vote-me" @click="ready = true">拿到了，開始作答</button>
      </template>
      <template v-else>
        <p v-if="bad" class="rounded-2xl bg-[#EFE3F5] px-4 py-2.5">你不用答對，假裝選一下就好，才不會被看出來。</p>
        <section v-for="(q, k) in list" :key="k" class="mt-1">
          <h3 class="font-black">{{ q.t }}（{{ q.star }} <span class="star">★</span>）</h3>
          <div class="opt mt-1.5" :class="day.mode === 'case' ? 'grid-cols-2' : ''"><button v-for="(o, i) in q.o" :key="o" type="button" :aria-pressed="a[k] === i" :data-test="`ans-${k}-${i}`" @click="pick(k, i)">{{ o }}<small v-if="!night && n.nx[`${k}-${i}`]" class="block text-[13px] text-[#6A645A]">{{ n.nx[`${k}-${i}`] === 1 ? '你刪掉了' : '你圈起來了' }}</small></button></div>
        </section>
        <section v-if="day.mode === 'case' && a[2] !== undefined" class="night rounded-[18px] p-4" data-test="case-break">
          <h3 class="text-lg font-black">論破{{ witName(day, a[2]) }}（1 <span class="star">★</span>）</h3>
          <p class="mt-1">哪一句是編的？</p><div class="opt mt-1.5"><button v-for="(t, i) in say(a[2])" :key="t" type="button" :aria-pressed="a[3] === i" :data-test="`ans-3-${i}`" @click="pick(3, i)">{{ t }}</button></div>
          <p class="mt-3">跟哪一樣東西對不起來？</p><div class="opt mt-1.5 grid-cols-2"><button v-for="(x, i) in ITEMS" :key="x" type="button" :aria-pressed="a[4] === i" :data-test="`ans-4-${i}`" @click="pick(4, i)">{{ itemName(day, x) }}</button></div>
        </section>
        <button type="button" class="btn" :disabled="!full || busy" data-test="story-vote-ok" @click="send">答完了</button>
      </template>
      <template v-if="night && !day.voted.length"><button type="button" class="btn line" :disabled="busy" data-test="story-tonight" @click="run(() => sayTonight(day.date))">不等明天，現在就說出真相</button><p class="text-[15px] text-[#6A645A]">沒人演的角色會把本子全部交出來，全隊一起換成最後三題。</p></template>
    </template>
    <template v-else>
      <p v-if="left.length">{{ mine ? '你答完了。' : '證人不用作答。' }}還在等：{{ left.map(u => day.names[u]).join('、') }}</p><p v-else>大家都答完了。把手機放在大家都看得到的地方。</p>
      <div class="hold py-4"><i v-html="doll(0)"></i></div>
      <button type="button" class="btn" :class="left.length ? 'line' : ''" :disabled="busy" data-test="secret-reveal" @click="run(() => revealDay(day.date))">{{ left.length ? '不等了，' : '' }}{{ night ? '對答案' : '公布真相' }}</button>
      <p v-if="left.length" class="text-[15px] text-[#6A645A]">有人先睡了也沒關係。明天早上六點後打開 App，會自動公布。</p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { castVote, onePhone, revealDay, sayTonight, secret } from '../../services/secret'
import { CN, voters, type SecretDay } from '../../utils/secret'
import { CASE_QS, type Item } from '../../utils/secretCase'
import { faking, goesOn, scriptOf } from '../../utils/secretScript'
import CaseBoard from './CaseBoard.vue'
import HowToWin from './HowToWin.vue'
import PhoneNeed from './PhoneNeed.vue'
import SecretNotes from './SecretNotes.vue'
import { doll } from './art'
import { asks, caseOf, itemName, sayOf, witName } from './story'
import { useAct } from './useAct'
import { useNotes } from './useNotes'

const props = defineProps<{ day: SecretDay }>()
/** 順序就是答案的代號，不能換 */
const ITEMS: Item[] = ['pic', 'photo', 'sheet', 'mine']
const { busy, run } = useAct()
const n = useNotes(props.day), night = computed(() => goesOn(props.day)), list = computed(() => asks(props.day))
const left = computed(() => voters(props.day).filter(u => !props.day.voted.includes(u))), mine = computed(() => props.day.voted.includes(secret.uid) || onePhone.value)
/** 現在換誰答；一支手機輪流傳，每人一支就只有自己 */
const uid = computed(() => onePhone.value ? left.value[0] || '' : left.value.includes(secret.uid) ? secret.uid : '')
const bad = computed(() => props.day.mode === 'script' && !night.value && faking(props.day, uid.value))
const ready = ref(!onePhone.value), a = ref<(number | undefined)[]>([])
watch(uid, () => { ready.value = !onePhone.value; a.value = [] })
// 旅伴選了今晚就說出真相，題目換了，重新選
watch(night, () => { a.value = [] })
const say = (w: number) => sayOf(props.day, w)
const pick = (k: number, i: number) => { if (k === 2 && a.value[2] !== i) a.value[3] = undefined; a.value[k] = i }
const need = computed(() => props.day.mode === 'case' ? CASE_QS : list.value.length)
const full = computed(() => Array.from({ length: need.value }, (_, k) => a.value[k]).every(x => x !== undefined))
const send = () => run(() => castVote(props.day.date, uid.value, { a: a.value.slice(0, need.value) as number[] }))
</script>
