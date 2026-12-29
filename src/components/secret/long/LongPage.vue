<template>
  <!-- 長篇劇本殺的一頁。一次只做一件事，做完按最下面的黃色按鈕 -->
  <div class="flow" :data-test="`long-${s.k}`">
    <!-- 換人看：手機要交出去，或自己的手機旁邊有人 -->
    <div v-if="gate" class="gate">
      <template v-if="here.length > 1"><p>把手機交給</p><h2>{{ who(gate.r) }}</h2><p>{{ gate.t }}，其他人先別看。</p></template>
      <template v-else><h2>{{ gate.h }}</h2><p>{{ gate.t }}，只有你能看。旁邊有人的話，先把手機轉過來。</p></template>
      <button type="button" class="go" data-test="long-open" @click="opened = true">{{ here.length > 1 ? `我是${who(gate.r)}` : '打開來看' }}</button>
    </div>

    <template v-else-if="s.k === 'film'">
      <div class="gate"><p>{{ s.id === 'open' ? '開場影片' : s.id === 'fin' ? '結尾影片' : `第${Z[s.c]}章影片` }}</p><h2>{{ s.id === 'open' ? b.t : s.id === 'fin' ? b.g.fin : b.ch[s.c].t }}</h2><p>大約 {{ filmSeconds(b, filmId) }} 秒，有音樂。</p><button type="button" class="go" data-test="long-play" @click="film = true">看影片</button><button type="button" class="lk" data-test="long-skip" @click="next">不看，下一步</button></div>
      <LongFilm v-if="film" :book="b" :id="filmId" :label="`${b.t}的影片`" @done="film = false; next()" />
    </template>

    <template v-else-if="s.k === 'meet'">
      <h2>四個角色</h2>
      <p class="m">這一頁大家都可以看。{{ b.era ? '寫的是他們現在的樣子。' : '' }}照著自己的個性和說話方式演，會更好玩。</p>
      <CastCards :book="b" :names="actors" />
      <button type="button" class="go" data-test="long-next" @click="next">{{ here.length > 1 ? '拿自己的祕密人設' : '看你的祕密人設' }}</button>
    </template>

    <template v-else-if="s.k === 'role'">
      <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的角色 -->
      <div class="mehead"><i v-html="longFace(b, s.r)"></i><div><p>{{ here.length > 1 ? who(s.r) : '你' }}演的是</p><h1>{{ b.roles[s.r] }}</h1></div></div>
      <p class="m">這一頁只有你能看。想不起來，可以到「翻記錄」再看一次。</p>
      <MyRole :book="b" :r="s.r" />
      <button type="button" class="go" data-test="long-next" @click="next">記住了，蓋起來</button>
    </template>

    <template v-else-if="s.k === 'day'">
      <div class="gate"><p v-if="b.era">你們的旅行</p><h2>第 {{ s.d + 1 }} 天</h2><p>今天看{{ LONG_DAYS[g.days][s.d].map(c => `第${Z[c]}章「${b.ch[c].t}」`).join('和') }}。</p><p v-if="b.era">你們現在走到這裡，會想起{{ b.ago }}的{{ LONG_DAYS[g.days][s.d].map(c => b.ch[c].when.replace(/^.*，/, '')).join('和') }}。</p><button type="button" class="go" data-test="long-next" @click="next">出發</button></div>
    </template>

    <template v-else-if="s.k === 'letter'">
      <h2>{{ b.lt }}</h2><p v-if="b.era" class="m">這封信是現在寄來的。</p>
      <div class="sheet"><p>{{ b.letters[s.c] }}</p><p class="sign">{{ b.from }}</p></div>
      <button type="button" class="go" data-test="long-next" @click="next">下一步</button>
    </template>

    <template v-else-if="s.k === 'book'">
      <h2>{{ here.length > 1 ? `${b.roles[s.r]}的本子` : '你的本子' }}</h2>
      <p class="m">第{{ Z[s.c] }}章：{{ b.ch[s.c].t }}。底色不一樣的，是你不想說的事。</p>
      <BookText :book="b" :r="s.r" :c="s.c" />
      <button type="button" class="go" data-test="long-next" @click="next">看完了，蓋起來</button>
    </template>

    <template v-else-if="s.k === 'docs'">
      <h2>大家都看得到的文件</h2><p class="m">{{ b.era ? `都是${b.ago}留下來的。` : '' }}點一下句子，可以畫重點。</p>
      <DocSheet v-for="d in docs" :key="d.i" :title="d.n" :then="thenOf(b, s.c)" :items="d.l.map((t, k) => ({ id: `d${d.i}.${k}`, t }))" :marks="marks" @mark="emit('mark', $event)" />
      <button type="button" class="go" data-test="long-next" @click="next">下一步</button>
    </template>

    <template v-else-if="s.k === 'item' && item">
      <h2>{{ who(item.by) }}找到一樣東西</h2>
      <div class="thing"><b>{{ item.n }}</b><p>{{ item.h }}</p></div>
      <template v-if="g.said[s.n] !== undefined"><p>{{ who(item.on) }}說了一句真話：</p><blockquote>「{{ item.say[g.said[s.n]] }}」</blockquote><button type="button" class="go" data-test="long-next" @click="next">下一步</button></template>
      <template v-else-if="shut"><p>已經揭曉了，這樣東西沒有拿去問。</p><button type="button" class="go" data-test="long-next" @click="next">下一步</button></template>
      <template v-else-if="!g.cast[item.on]"><p>這樣東西跟{{ b.roles[item.on] }}有關。被問到的人，一定要說一句真話。</p><button type="button" class="go" :disabled="busy" data-test="long-ask" @click="run(() => askBot(doc, b, s.k === 'item' ? s.n : 0))">問{{ b.roles[item.on] }}</button></template>
      <template v-else-if="here.includes(item.on)">
        <button v-if="here.length > 1 && !opened" type="button" class="go" data-test="long-open" @click="opened = true">把手機交給{{ who(item.on) }}，挑一句真話</button>
        <template v-else><p>{{ who(item.by) }}拿來問{{ here.length > 1 ? who(item.on) : '你' }}。兩句都是真的，挑一句說：</p><div class="opts one"><button v-for="(t, i) in item.say" :key="i" type="button" :disabled="busy" :data-test="`long-say-${i}`" @click="run(() => sayLong(doc, s.k === 'item' ? s.n : 0, i))">{{ t }}</button></div></template>
      </template>
      <template v-else><p>這樣東西跟{{ who(item.on) }}有關。等{{ who(item.on) }}在自己的手機上挑一句真話，這裡就會出現。</p><button type="button" class="go" data-test="long-next" @click="next">先往下看</button><p class="m">晚一點可以到「翻記錄」看說了什麼。</p></template>
    </template>

    <template v-else-if="s.k === 'talk'">
      <h2>晚上聊天</h2><p class="m">{{ b.era ? `現在的你們，坐在一起聊${b.ago}的事。` : '' }}沒有東西可以逼問的時候，大家說的話不一定是真的。真人也可以說謊。</p>
      <template v-for="(c, i) in s.cs" :key="c"><hr v-if="i"><h3 v-if="b.era">聊起{{ thenOf(b, c) }}</h3><div class="say flow"><div v-for="r in bots" :key="r"><b>{{ b.roles[r] }}</b><p>{{ talkOf(b.talk[r][c]).say }}</p></div></div></template>
      <button type="button" class="go" data-test="long-next" @click="next">下一步</button>
    </template>

    <template v-else-if="s.k === 'check'">
      <h2>今晚的檢查</h2><p class="m">{{ g.players.length > 1 ? '大家一起討論，一支手機回答就好。' : '' }}{{ hard ? '答案最後一晚才公布，之前都可以改。' : '只能答一次。' }}</p>
      <h4 v-if="b.era" class="era">問的是{{ thenOf(b, s.c) }}</h4>
      <h3>{{ check[1] }}</h3>
      <div class="opts"><button v-for="(t, i) in check[2]" :key="i" type="button" :disabled="busy || shut || (!hard && saved !== undefined)" :class="hard || saved === undefined ? '' : i === check[3] ? 'yes' : i === saved ? 'no' : ''" :aria-pressed="(hard || saved === undefined) && (pick ?? saved) === i" :data-test="`long-check-${i}`" @click="pick = i">{{ t }}</button></div>
      <template v-if="!hard && saved !== undefined"><p>{{ saved === check[3] ? '答對了，全隊 1 顆星。' : '可惜，不是。' }}{{ check[4] }}</p><button type="button" class="go" data-test="long-next" @click="next">下一步</button></template>
      <template v-else-if="shut"><p>已經揭曉了，不能再改。</p><button type="button" class="go" data-test="long-next" @click="next">下一步</button></template>
      <button v-else type="button" class="go" :disabled="busy || (pick ?? saved) === undefined" data-test="long-check-go" @click="sendCheck">{{ (pick ?? saved) === undefined ? '先選一個' : '就選這個' }}</button>
    </template>

    <template v-else-if="s.k === 'stamp'">
      <h2>{{ s.cs.length > 1 ? '兩張郵票' : '一張郵票' }}</h2>
      <p v-for="c in s.cs" :key="c">第{{ Z[c] }}章「{{ b.ch[c].t }}」：{{ hard ? '收好了。兩題都對的，最後一晚會蓋上「全對」。' : chapterRight(b, g.chk, c) === 2 ? '兩題都對，蓋上「全對」。' : chapterRight(b, g.chk, c) ? '對了一題。' : '兩題都沒對。' }}</p>
      <LongArt :fact="hard ? { ...fact, got: fact.got.map(x => Math.min(x, 1)) } : fact" kind="sheet" />
      <p class="m">{{ b.g.step }}六章都全對，最後會拿到精美版海報。</p>
      <button type="button" class="go" data-test="long-next" @click="next">{{ s.d < g.days - 1 ? '睡覺，明天見' : '下一步' }}</button>
    </template>

    <!-- 旅伴按了「不等了」：答案收不進去，讓他直接去看結局 -->
    <div v-else-if="s.k === 'final' && shut" class="gate" data-test="long-shut"><h2>已經揭曉了</h2><p>{{ waiting.includes(g.cast[s.r]) ? `${here.length > 1 ? who(s.r) : '你'}還沒交，這次由程式代答。` : '答案已經交了。' }}</p><button type="button" class="go" data-test="long-next" @click="next">去看結局</button></div>
    <template v-else-if="s.k === 'final'">
      <h2>最後一晚</h2><p class="m">跟你有關的那題不用答。想不起來，就翻記錄或看筆記，筆記裡可以先把不可能的劃掉。交出去就不能改。</p>
      <template v-for="q in asks" :key="q"><h3>{{ b.finals[q].q }}</h3><div class="opts" :class="b.finals[q].o ? 'one' : 'three'"><button v-for="[t, i] in choices(b, q, s.r)" :key="i" type="button" :aria-pressed="draft[q] === i" :class="notes.cut[q]?.includes(i) ? 'cut' : ''" :data-test="`long-final-${q}-${i}`" @click="draft[q] = i">{{ t }}</button></div></template>
      <button type="button" class="go" :disabled="busy || left > 0" data-test="long-send" @click="send">{{ left ? `還有 ${left} 題` : '就這樣，交出去' }}</button>
    </template>

    <template v-else-if="s.k === 'wait'">
      <div class="gate"><h2>{{ waiting.length ? '等大家交卷' : g.players.length > 1 ? '大家都交了' : '答案交出去了' }}</h2><p v-if="waiting.length">還沒交的：{{ waiting.map(u => g.names[u]).join('、') }}。</p><p>{{ g.players.length > 1 ? '人坐在一起，再按揭曉。大家的手機會一起公布。' : '準備好就揭曉。' }}</p><button type="button" class="go" :disabled="busy || (waiting.length > 0 && !sure)" data-test="long-reveal" @click="run(() => revealLong(doc, b, new Date()))">{{ busy ? '算分數中' : '揭曉' }}</button><button v-if="waiting.length && !sure" type="button" class="lk" @click="sure = true">不等了，沒交的由程式代答</button></div>
    </template>

    <template v-else-if="s.k === 'end'">
      <h2>{{ b.last.who }}</h2><div class="sheet"><p v-for="t in b.last.l" :key="t">{{ t }}</p></div>
      <p class="mt-6">{{ won ? `全隊答對${N[b.end.need]}題以上，好結局` : '還差一點，另一個結局' }}</p><h1 class="text-[#F2B91D]">{{ (won ? b.end.win : b.end.lose)[0] }}</h1><p>{{ (won ? b.end.win : b.end.lose)[1] }}</p>
      <button type="button" class="go" data-test="long-next" @click="next">看每一題的答案</button>
    </template>

    <template v-else-if="s.k === 'result' && g.end">
      <h2>揭曉</h2><p class="big">{{ g.end.ok }} 題</p><p>{{ N[b.finals.length] }}個大問題，全隊答對了 {{ g.end.ok }} 題。每一題要超過一半的人答對，才算全隊答對。</p>
      <div v-for="(x, q) in b.finals" :key="q" class="res"><h3>{{ x.q }}</h3><p class="ans">{{ choice(q, x.a) }}</p><ul class="my-2"><li v-for="r in ROLES.filter(r => r !== q)" :key="r" :class="Number(g.end!.g[r][q]) === x.a ? '' : 'no'"><span>{{ who(r) }}</span><span>{{ choice(q, Number(g.end!.g[r][q])) }}</span><b>{{ Number(g.end!.g[r][q]) === x.a ? '對' : '錯' }}</b></li></ul><p>{{ x.how }}</p></div>
      <h2 class="mt-6">星星</h2>
      <ul class="stars"><li v-for="r in ranks" :key="r"><span>{{ who(r) }}</span><b>{{ g.end.star[r] }} 顆</b></li><li><span>全隊的檢查</span><b>{{ g.end.chk }} 顆，滿分 {{ b.checks.length }}</b></li></ul>
      <p class="m">答對別人的祕密 2 顆，每有一個人沒猜到你的祕密 1 顆。{{ b.g.star }}{{ bots.length ? '程式演的角色，是用「一般仔細」的程度作答。' : '' }}</p>
      <template v-if="hard"><h2 class="mt-6">檢查題的答案</h2><p v-for="(c, n) in b.checks" :key="n"><b :class="g.chk[n] === c[3] ? 'text-[#BFE0C6]' : 'text-[#F0BFB0]'">{{ g.chk[n] === c[3] ? '對' : '錯' }}</b>　{{ c[1] }}<br>{{ c[2][c[3]] }}</p></template>
      <button type="button" class="go" data-test="long-next" @click="next">看你們的獎勵</button>
    </template>

    <template v-else-if="s.k === 'reward'">
      <h2>{{ b.g.done }}</h2><LongAwards :fact="fact" :chapter-six="won" />
      <button type="button" class="go" data-test="long-next" @click="next">看完整的真相</button>
    </template>

    <template v-else-if="s.k === 'truth'">
      <h2>那幾天的真相</h2><p v-for="t in b.truth" :key="t">{{ t }}</p>
      <template v-if="bots.length"><h2 class="mt-6">誰說了謊</h2><template v-for="r in bots" :key="r"><h3>{{ b.roles[r] }}</h3><p v-for="t in lies(r)" :key="t.say"><span class="text-[#C3D0D6]">「{{ t.say }}」</span><br>{{ t.real }}</p></template></template>
      <button type="button" class="go" data-test="long-next" @click="next">看完了</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { LONG_DAYS, type LongPlay } from '../../../../shared/longBook'
import { askBot, castLong, revealLong, sayLong, setLongCheck, type LongNotes } from '../../../services/longGame'
import { CHAPTERS as Z, ROLES, chapterRight, talkOf, thenOf, wonLong, type LongAt, type LongGame } from '../../../utils/longGame'
import type { LongFact } from '../../../utils/secretAward'
import { useAct } from '../useAct'
import BookText from './BookText.vue'
import CastCards from './CastCards.vue'
import DocSheet from './DocSheet.vue'
import LongArt from './LongArt.vue'
import LongAwards from './LongAwards.vue'
import LongFilm from './LongFilm.vue'
import MyRole from './MyRole.vue'
import { longFace } from './art'
import { choices } from './choices'
import { filmSeconds } from './film'

const props = defineProps<{ doc: string; book: LongPlay; g: LongGame; step: LongAt; /** 這支手機上的角色 */ here: number[]; marks: string[]; notes: LongNotes; fact: LongFact }>()
const emit = defineEmits<{ next: []; mark: [id: string] }>()
const N = '零一二三四五六', { busy, run } = useAct()
const b = computed(() => props.book), s = computed(() => props.step)
/** 答案最後才公布的那一本 */
const hard = computed(() => props.book.end.need > 4), won = computed(() => wonLong(props.book, props.g))
const actors = computed(() => props.g.cast.map(u => u ? props.g.names[u] : '程式演')), bots = computed(() => ROLES.filter(r => !props.g.cast[r]))
/** 角色加上是誰演的；只有自己的時候寫「你」 */
const who = (r: number) => props.here.length === 1 && props.here[0] === r ? '你' : props.g.cast[r] ? `${props.book.roles[r]}（${props.g.names[props.g.cast[r]]}）` : props.book.roles[r]
const opened = ref(false), film = ref(false), pick = ref<number>(), draft = ref<Record<number, number>>({}), sure = ref(false)
watch(() => props.step, () => { opened.value = false; pick.value = undefined; draft.value = {}; sure.value = false })
/** 有祕密的頁先遮住。只有自己一個人玩就不用 */
const gate = computed(() => {
  const x = props.step
  if (opened.value || props.g.players.length < 2) return null
  return x.k === 'role' ? { r: x.r, h: '你的祕密人設', t: '這一頁寫的是你的祕密' } : x.k === 'book' ? { r: x.r, h: `第${Z[x.c]}章，你的本子`, t: '這一頁是你的本子' } : x.k === 'final' ? { r: x.r, h: '最後的問題', t: '最後的問題要自己答' } : null
})
const next = () => emit('next')
const docs = computed(() => props.book.docs.map((d, i) => ({ ...d, i })).filter(d => d.ch === props.step.c))
const item = computed(() => props.step.k === 'item' ? props.book.items[props.step.n] : undefined)
const check = computed(() => props.book.checks[props.step.k === 'check' ? props.step.n : 0]), saved = computed(() => props.step.k === 'check' ? props.g.chk[props.step.n] : undefined)
const sendCheck = () => run(async () => {
  const x = props.step, k = pick.value ?? saved.value
  if (x.k !== 'check' || k === undefined) return
  if (k !== saved.value) await setLongCheck(props.doc, x.n, k)
  if (hard.value) next()
})
const asks = computed(() => props.step.k === 'final' ? props.book.finals.map((_, q) => q).filter(q => props.step.k === 'final' && q !== props.step.r) : [])
const left = computed(() => asks.value.filter(q => draft.value[q] === undefined).length)
const send = () => run(async () => {
  if (props.step.k !== 'final') return
  await castLong(props.doc, props.g.cast[props.step.r], props.book.finals.map((_, q) => draft.value[q] ?? -1))
  next()
})
const waiting = computed(() => props.g.players.filter(u => !props.g.voted.includes(u)))
/** 揭曉後就不收答案了。還沒看到這裡的人要能一路往下看 */
const shut = computed(() => props.g.phase !== 'play')
// 揭曉了就自己往下走
watch(() => props.step.k === 'wait' && props.g.phase === 'done', yes => { if (yes) next() }, { immediate: true })
const choice = (q: number, i: number) => props.book.finals[q].o?.[i] ?? props.book.roles[i] ?? '沒有作答'
const ranks = computed(() => [...ROLES].sort((x, y) => props.g.end!.star[y] - props.g.end!.star[x]))
const lies = (r: number) => props.book.talk[r].map(talkOf).filter(t => t.real)
const filmId = computed(() => props.step.k !== 'film' ? 'open' : props.step.id === 'fin' ? won.value ? 'win' : 'lose' : props.step.id)
</script>
