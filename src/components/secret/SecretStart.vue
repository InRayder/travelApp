<template>
  <!-- 早上：選玩法、選誰玩 -->
  <div class="flex flex-col gap-3" data-test="secret-start">
    <PhoneNeed kind="table" note="一個人選，大家都看得到" />
    <section v-if="cont" class="night rounded-[18px] p-4 grid gap-2" data-test="secret-continue"><h2 class="text-lg font-black">「{{ scriptOf(cont).t }}」還沒完</h2><p class="leading-relaxed">沒人演的本子，今天會在路上輪流撿到，晚上說出真相。角色和筆記都接著用。</p><button type="button" class="btn" :disabled="busy" data-test="secret-continue-go" @click="run(() => startSecretDay(date, 'script', cont!.players, { cont }))">接著玩第二天</button></section>
    <h2 class="text-xl font-black">{{ cont ? '或是換一種玩' : '今天玩哪一種？' }}</h2>
    <div class="opt">
      <button v-for="m in MODES" :key="m.id" type="button" :aria-pressed="mode === m.id" :disabled="people.length < m.min" :class="people.length < m.min ? 'opacity-50' : ''" :data-test="`secret-mode-${m.id}`" @click="mode = m.id">
        <b class="text-lg">{{ m.name }}</b><span class="float-right text-sm text-[#6A645A]">{{ CN(m.min) }}個人以上</span><span class="block text-[15px] text-[#6A645A]">{{ m.desc }}</span>
      </button>
    </div>
    <button type="button" class="btn line" data-test="secret-random" @click="random">幫我們隨機抽</button>

    <template v-if="mode === 'case'">
      <h3 class="mt-1 font-black">哪一個案子？</h3>
      <div class="opt"><button v-for="(c, i) in CASES" :key="c.n" type="button" class="!grid grid-cols-[52px_1fr] gap-3 items-center" :aria-pressed="k === i" :data-test="`secret-case-${i}`" @click="k = i"><i class="block [&_svg]:h-[52px] [&_svg]:w-[52px]" v-html="caseArt(i)"></i><span><b class="text-lg">{{ c.n }}</b><span v-if="seenCase(i)" class="tag ml-2">玩過，真相會不一樣</span><span class="block text-[15px] text-[#6A645A]">{{ c.d }}</span></span></button></div>
      <p class="text-[15px] text-[#6A645A]">一天玩完。兩個人當證人，一個說謊，其他人當偵探。{{ picked.length === 2 ? '只有兩個人時，另一個證人由阿琵演。' : '' }}</p>
    </template>
    <template v-if="mode === 'script'">
      <h3 class="mt-1 font-black">哪一個劇本？</h3>
      <div class="opt"><button v-for="x in books" :key="x.id" type="button" :aria-pressed="sc === x.id" :disabled="!!x.no" :class="x.no ? 'opacity-50' : ''" :data-test="`secret-script-${x.id}`" @click="sc = x.id"><b class="text-lg">{{ x.s.t }}</b><span class="block text-[15px] text-[#6A645A]">{{ x.s.d }}</span><span class="mt-1.5 flex flex-wrap gap-1.5"><span v-if="x.own" class="tag !bg-[#FBF0CB]">Claude 寫的</span><span class="tag">{{ x.s.roles.length }} 個角色</span><span class="tag inline-flex items-center">{{ LV_NAMES[x.s.lv.lv] }}<i class="lvb" aria-hidden="true"><u v-for="z in 5" :key="z" :class="z <= x.s.lv.lv + 1 ? 'on' : ''"></u></i></span><span class="tag">{{ x.no || (x.s.crime ? '有兇手和共犯' : x.two ? '建議玩兩天' : '人數剛好') }}</span><span v-if="!x.no" class="tag">{{ x.fit ? '跟今天的行程很搭' : /哪裡|都/.test(x.s.fit) ? '哪裡都能玩' : `配${x.s.fit}最好` }}</span></span></button></div>
      <ScriptAsk :players="picked.length" @added="added" />
      <p v-if="book" class="rounded-2xl bg-[#F3ECDA] px-4 py-2.5 leading-relaxed" data-test="secret-level"><b class="block text-[#A5312A]">「{{ book.t }}」有多難</b>{{ lvWhy(book.lv, !!book.crime) }}<button v-if="mine" type="button" class="block min-h-11 font-bold underline underline-offset-2" data-test="secret-script-drop" @click="drop">{{ sure ? '真的要刪掉？再按一次' : '刪掉這一本' }}</button></p>
      <p v-if="book?.crime" class="rounded-2xl bg-[#FBF0CB] px-4 py-2.5 leading-relaxed" data-test="secret-crime-note">路上撿到東西，可以拿去逼問別人。誰是兇手，讀到第三章才知道。{{ fill ? `試玩只有三個人，${EXTRA.name}由 App 來演。` : '' }}</p>
      <p v-if="book && lack" class="rounded-2xl bg-[#FBF0CB] px-4 py-2.5 leading-relaxed" data-test="secret-two-days">有{{ CN(lack) }}個角色沒人演，他們的本子第二天才會到。第一天晚上先答檢查點，明天再說真相。{{ lastDay ? '不過今天是最後一天，晚上要選「不等明天」，一次把本子都打開。' : '不想等的話，晚上也可以一次打開。' }}</p>
      <p class="text-[15px] text-[#6A645A]">每人演一個角色，角色隨機發。故事是固定的，一趟只能玩一次。地點不搭也能玩。{{ mine ? '大家的手機都看得到這一本，不用另外傳。' : '' }}</p>
    </template>

    <p v-if="mode === 'pin'" class="rounded-2xl bg-[#F3ECDA] px-4 py-2.5 leading-relaxed" data-test="secret-about">白天要私下聊天、對暗號，兩支手機並排對票根。{{ picked.length > 4 ? '五、六個人有兩個間諜。' : '三、四個人有一個間諜。' }}{{ onePhone ? '共用一支手機也能玩，票根會一起出現在畫面上。' : '' }}</p>
    <p v-if="mode === 'bomb'" class="rounded-2xl bg-[#F3ECDA] px-4 py-2.5 leading-relaxed" data-test="secret-about">{{ picked.length === 2 ? '說明書撕成三份，沒動手的人拿兩份。' : picked.length === 3 ? '說明書撕成三份，每人一份。' : picked.length === 4 ? '說明書撕成四份，每人一份。' : picked.length === 5 ? '說明書撕成四份，還有一個人負責動手，只能聽大家說。' : '說明書撕成四份，還有一個人動手、一個人看時間。' }}三關輪流換人動手，晚上全部的人要坐在一起。{{ onePhone ? '共用一支手機時，每一關先輪流看過、記起來再開始。' : '' }}</p>

    <h3 class="mt-1 font-black">今天誰要玩？</h3>
    <div class="faces" role="group" aria-label="今天誰要玩">
      <button v-for="(p, i) in people" :key="p.uid" type="button" class="face" :aria-pressed="picked.includes(p.uid)" :disabled="must === p.uid" :class="must === p.uid ? '!opacity-100' : ''" @click="toggle(p.uid)"><i v-html="doll(i)"></i><span>{{ p.name }}</span></button>
    </div>
    <p v-if="waitingJoin.length" class="text-[15px] text-[#6A645A]">還沒回答要不要參加：{{ waitingJoin.join('、') }}。他們打開 App 的「今天」頁就看得到邀請。</p>
    <p v-if="onePhone" class="text-[15px] text-[#6A645A]">少了誰？到「設定 → 行程資訊」加旅伴。</p>

    <details v-if="mode === 'all' && !onePhone" class="box" data-test="secret-custom">
      <summary class="min-h-8 font-bold cursor-pointer">自己出一個任務（可不填）</summary>
      <p class="mt-1 text-[15px] text-[#6A645A]">會隨機發給一位旅伴，不會是你。類型和關鍵字會變成線索，你猜中自己出的題不算星星。</p>
      <textarea v-model="own.t" rows="2" maxlength="40" class="mt-2 w-full rounded-xl border border-[#B9AF99] px-3 py-2" placeholder="例如：讓大家一起唱生日快樂歌" aria-label="任務"></textarea>
      <div class="mt-2 grid grid-cols-6 gap-1.5" role="group" aria-label="類型"><button v-for="k in TASK_KINDS" :key="k" type="button" class="min-h-11 rounded-xl border-2" :class="own.k === k ? 'border-[#E6B422] bg-[#FBF0CB]' : 'border-[#E6DDC8]'" :aria-pressed="own.k === k" @click="own.k = k">{{ k }}</button></div>
      <input v-model="own.w" maxlength="8" class="mt-2 w-full h-12 rounded-xl border border-[#B9AF99] px-3" placeholder="關鍵字，例如：蛋糕" aria-label="關鍵字" />
    </details>

    <button type="button" class="btn" :disabled="!!problem || busy" data-test="secret-deal" @click="go">{{ busy ? '發牌中…' : mode === 'case' ? '開始辦案' : mode === 'script' ? '發本子' : '開始發任務' }}</button>
    <p class="text-[15px] text-[#6A645A]" role="status">{{ problem || '發了之後，今天就不能換玩法。' }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { CASES } from '../../data/secretCases'
import { SCRIPTS, type Script, type ScriptId } from '../../data/secretScripts'
import { TASK_KINDS, type TaskKind } from '../../data/secretTasks'
import { EXTRA, isPlayer, onePhone, pastDays, secret, secretPeople, startSecretDay, waitingJoin } from '../../services/secret'
import { myScripts, removeScript } from '../../services/scriptBooks'
import { useTripStore } from '../../stores/trip'
import { kindOf } from '../../utils/placeKind'
import { LV_NAMES, lvWhy } from '../../utils/scriptLevel'
import { CN, MAX_PLAYERS, MODES, toContinue, type SecretMode } from '../../utils/secret'
import { fitsScript, scriptOf } from '../../utils/secretScript'
import { dayIsoDate } from '../../utils/today'
import PhoneNeed from './PhoneNeed.vue'
import ScriptAsk from './ScriptAsk.vue'
import { doll } from './art'
import { caseArt } from './caseArt'
import { useAct } from './useAct'

const props = defineProps<{ date: string }>()
const { busy, run } = useAct()
const people = secretPeople
const mode = ref<SecretMode>(people.value.length > 2 ? 'spy' : 'all'), picked = ref<string[]>([])
/** 每人一支手機時，發牌的人自己一定要玩 */
const must = computed(() => onePhone.value ? '' : secret.uid)
watch(people, l => { picked.value = l.map(p => p.uid).sort((a, b) => Number(b === must.value) - Number(a === must.value)).slice(0, MAX_PLAYERS) }, { immediate: true })
const toggle = (u: string) => { if (picked.value.includes(u)) picked.value = picked.value.filter(x => x !== u); else if (picked.value.length < MAX_PLAYERS) picked.value = [...picked.value, u] }
/** 今天去的地方是哪幾種，用來看劇本搭不搭；是不是最後一天，兩天的劇本要提醒 */
const store = useTripStore(), dayAt = store.days.findIndex((_, i) => dayIsoDate(store.startDate, i) === props.date), lastDay = dayAt === store.days.length - 1
const kinds = new Set((store.days[dayAt]?.events || []).map(kindOf))
const past = computed(() => pastDays(props.date)), cont = computed(() => { const d = toContinue(past.value); return d && isPlayer(d) ? d : undefined })
const seenCase = (i: number) => past.value.some(d => d.mode === 'case' && d.k === i)
/** 試玩只有三個人，要四個人的劇本由 App 補一個 */
const canFill = (n: number) => secret.kind === 'demo' && n === 3
const shelf = computed((): { id: string; s: Script; own?: string }[] => [...myScripts.value.map(m => ({ id: m.id, s: m.script, own: m.own })), ...SCRIPTS.map(s => ({ id: s.id, s }))])
const books = computed(() => shelf.value.map(({ id, s, own }) => ({
  id, s, own, two: s.roles.length > picked.value.length, fit: s.fk.some(x => kinds.has(x)),
  no: past.value.some(d => own ? d.own === own : d.sc === s.id) ? '這趟玩過了' : s.crime ? fitsScript(s, picked.value.length + (canFill(picked.value.length) ? 1 : 0)) ? '' : `剛好${CN(s.roles.length)}個人才能玩` : s.roles.length < picked.value.length ? '你們人太多' : '',
})).sort((a, b) => Number(!!a.no) - Number(!!b.no) || Number(!!b.own) - Number(!!a.own) || a.s.roles.length - b.s.roles.length))
const freshCase = () => { const l = CASES.map((_, i) => i), f = l.filter(i => !seenCase(i)); return any(f.length ? f : l) }
const any = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)]
const k = ref(freshCase()), sc = ref(''), at = computed(() => shelf.value.find(x => x.id === sc.value)), book = computed(() => at.value?.s), mine = computed(() => at.value?.own), fill = computed(() => !!book.value?.crime && canFill(picked.value.length)), lack = computed(() => book.value?.crime ? 0 : Math.max(0, (book.value?.roles.length || 0) - picked.value.length))
/** 人數變了，選到的劇本不能玩就換成人數剛好的 */
watch(books, l => { if (!l.some(x => x.id === sc.value && !x.no)) sc.value = l.find(x => !x.no)?.id || '' }, { immediate: true })
/** 剛寫好的那一本：直接選起來。從聊天給的連結打開（?book=）也一樣 */
const route = useRoute()
const added = (id: string) => { mode.value = 'script'; sc.value = id }
watch([books, () => route?.query.book], ([l, id], was) => { if (typeof id === 'string' && l.some(x => x.id === id) && !(was[0] || []).some(x => x.id === id)) added(id) }, { immediate: true })
const sure = ref(false)
watch(sc, () => { sure.value = false })
const drop = () => run(async () => { if (sure.value) await removeScript(sc.value); else sure.value = true })
const random = () => {
  mode.value = any(MODES.filter(m => m.min <= people.value.length && (m.id !== 'script' || books.value.some(x => !x.no)))).id
  k.value = freshCase()
  sc.value = any(books.value.filter(x => !x.no))?.id || ''
}
const own = reactive<{ t: string; k: TaskKind; w: string }>({ t: '', k: '說話', w: '' })
const problem = computed(() => {
  const need = MODES.find(m => m.id === mode.value)!.min
  if (picked.value.length < need) return `這個玩法要${CN(need)}個人以上`
  if (mode.value === 'script' && !sc.value) return '這個人數的劇本都玩過了，換一種玩法'
  if (mode.value === 'all' && own.t.trim() && !own.w.trim()) return '自己出的任務還沒填關鍵字'
  return ''
})
const go = () => run(() => {
  const order = people.value.map(p => p.uid).filter(u => picked.value.includes(u))
  const custom = mode.value === 'all' && !onePhone.value && own.t.trim() ? { t: own.t.trim(), k: own.k, w: own.w.trim() } : null
  if (mode.value === 'script' && fill.value) order.push(EXTRA.uid)
  return startSecretDay(props.date, mode.value, order, mode.value === 'case' ? { k: k.value } : mode.value === 'script' ? mine.value ? { own: mine.value } : { sc: sc.value as ScriptId } : { custom })
})
</script>
