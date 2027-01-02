<template>
  <!-- 從 LINE 點進來的投票頁：不用下載、不用登入。選名字、一張一張投、投完還能加地點 -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#2E2C29]" data-test="vote-page">
    <div class="w-full max-w-[520px] min-h-full mx-auto px-4 pt-[max(20px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))] flex flex-col">
      <p v-if="step === 'load'" class="m-auto text-lg font-bold" role="status"><font-awesome-icon icon="fa-solid fa-spinner" spin class="mr-2" />打開投票中…</p>

      <div v-else-if="step === 'error'" class="m-auto text-center flex flex-col items-center gap-3" data-test="vote-error">
        <p class="text-2xl font-black">{{ gone ? '這個連結不能用了' : '打不開投票' }}</p><p class="text-[#625C52]">{{ error }}</p>
        <button v-if="!gone" type="button" class="btn max-w-[240px]" @click="load">再試一次</button>
      </div>

      <template v-else-if="page">
        <header class="pb-3"><p class="text-[15px] text-[#625C52] break-words">{{ page.title }}{{ page.days ? `，${page.days} 天` : '' }}</p>
          <h1 class="text-[27px] leading-tight font-black">{{ step === 'who' ? '你是誰？' : heading }}</h1>
          <p class="text-[15px] text-[#625C52]">{{ step === 'who' ? `${page.by ? `${page.by}請大家投票。` : ''}選名字就能投，不用登入。` : under }}</p></header>

        <template v-if="step === 'who'">
          <button v-for="p in page.people" :key="p.id" type="button" class="mt-2 w-full min-h-[60px] px-4 rounded-[19px] bg-[#F3ECDA] flex items-center text-left text-[17px] font-bold" data-test="who-pick" @click="iAm({ who: p.id })"><span class="flex-1 min-w-0 break-words">{{ p.name }}</span><small class="text-[14px] font-normal text-[#625C52]">{{ page.places.length && !p.left ? '投過了，可以改' : '' }}</small></button>
          <form class="mt-5" @submit.prevent="typed.trim() && iAm({ name: typed.trim() })">
            <label class="block font-bold">上面沒有我<input v-model="typed" maxlength="20" autocomplete="off" enterkeyhint="go" class="in" placeholder="打你的名字" data-test="who-name" /></label>
            <button v-if="typed.trim()" type="submit" class="btn" data-test="who-go">就用這個名字</button>
          </form>
        </template>

        <template v-else>
          <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的圖 -->
          <div class="mb-3 rounded-[22px] overflow-hidden bg-[#CFE0F2]" aria-hidden="true"><svg viewBox="0 90 290 146" class="block w-full" v-html="TD_PALS"></svg></div>
          <p v-if="error" class="mb-3 rounded-2xl bg-[#FBE3DC] px-4 py-3 font-bold text-[#7E2A18]" role="alert" data-test="send-error">{{ error }}<button v-if="unsent" type="button" class="min-h-11 ml-2 underline" data-test="send-again" @click="finish">再送一次</button></p>
          <button v-if="left.length" type="button" class="btn" data-test="vote-start" @click="start(left)">{{ left.length === page.places.length ? '開始投' : `還有 ${left.length} 個沒投，接著投` }}</button>
          <button v-else-if="page.places.length" type="button" class="btn is-soft" data-test="vote-again" @click="start(page.places)">改我的票</button>
          <form v-if="adding" class="mt-3" @submit.prevent="add"><label class="block font-bold">還想去哪裡？<input ref="input" v-model="place" maxlength="40" autocomplete="off" enterkeyhint="send" class="in" placeholder="例如：河內藤園" data-test="add-name" /></label><button type="submit" class="btn" :disabled="!place.trim() || busy" data-test="add-go">{{ busy ? '加進去中…' : '加進去' }}</button></form>
          <button v-else type="button" class="btn is-soft" data-test="add-open" @click="openAdd">我也想去別的地方</button>
          <p v-if="added" class="mt-3 text-[15px] font-bold text-[#2F6B33]" role="status">加了「{{ added }}」，大家投票時就會看到。</p>
          <ul v-if="page.places.length && !left.length" class="mt-5" data-test="my-votes"><li v-for="p in page.places" :key="p.id" class="py-2 flex gap-3 border-b-[1.5px] border-[#EAE3D0]"><span class="flex-1 min-w-0 break-words">{{ p.name }}</span><b class="shrink-0">{{ picks[p.id] ? PICK_NAME[picks[p.id]] : '' }}</b></li></ul>
          <div class="mt-auto pt-6 flex items-center gap-3 text-[15px] text-[#625C52]"><span class="flex-1">關掉這頁就能回 LINE</span><button type="button" class="min-h-11 font-bold underline" data-test="not-me" @click="switchWho">不是{{ myName }}？</button></div>
        </template>
      </template>
    </div>
    <VoteDeck v-if="cards.length" :cards="cards" :picks="picks" :wanted="id => page?.wants?.[id] || []" @pick="pick" @star="star" @done="finish" @close="finish" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import VoteDeck from '../components/pool/VoteDeck.vue'
import { TD_PALS } from '../components/today/art'
import { PICK_NAME, type Pick } from '../services/ideaPool'
import { openVote, sendPlace, sendVotes, VoteError, type VotePage, type VotePlace, type Who } from '../services/voteLink'
import { useTripListStore } from '../stores/tripList'
import { useTripStore } from '../stores/trip'

const route = useRoute(), router = useRouter()
const code = String(route.query.c || '')
const KEY = `easy_trip_vote_v1:${code.slice(0, 200)}`

const page = ref<VotePage | null>(null), step = ref<'load' | 'error' | 'who' | 'mine'>('load')
const error = ref(''), gone = ref(false), busy = ref(false)
const who = ref<Who | null>(null), typed = ref('')
/** 我的票；dirty 是還沒送出去的。都先記在手機，關掉再打開不會不見 */
const picks = reactive<Record<string, Pick>>({}), dirty = reactive<Record<string, Pick>>({})
const unsent = computed(() => Object.keys(dirty).length)

const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ who: who.value, dirty })) } catch { /* 存不了就算了 */ } }
function recall() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    if (v.who && (typeof v.who.who === 'string' || typeof v.who.name === 'string')) { who.value = v.who; Object.assign(dirty, v.dirty || {}) }
  } catch { /* 壞掉就重新選 */ }
}

const left = computed(() => (page.value?.places || []).filter(p => !picks[p.id]))
const myName = computed(() => { const w = who.value; return !w ? '' : 'name' in w ? w.name : page.value?.people.find(p => p.id === w.who)?.name || '我' })
const done = computed(() => page.value?.done || [])
const heading = computed(() => left.value.length ? `${myName.value}，輪到你投` : page.value!.places.length ? '投好了' : done.value.length ? '已經決定好了' : '還沒有地方可以投')
const under = computed(() => {
  const p = page.value!
  if (left.value.length) return `${left.value.length} 個地方，一張一張看，大概 1 分鐘。`
  if (!p.places.length) return done.value.length ? `去${done.value.map(d => d.name).join('、')}` : '想去哪裡，可以先加進來。'
  const others = p.people.filter(x => x.left && x.id !== p.me && x.name !== myName.value).map(x => x.name)
  return others.length ? `還差${others.length > 3 ? `${others.length} 個人` : others.join('、')}。決定了會再跟你說。` : '大家都投完了，決定了會再跟你說。'
})

async function load() {
  step.value = 'load'
  error.value = ''
  try {
    const id = who.value && 'who' in who.value ? who.value.who : ''
    const p = await openVote(code, id)
    page.value = p
    // 名單改過，原本選的人不見了：重新選
    if (id && !p.me) who.value = null
    Object.keys(picks).forEach(k => delete picks[k])
    Object.assign(picks, p.picks || {}, dirty)
    step.value = who.value ? 'mine' : 'who'
  } catch (e) {
    gone.value = e instanceof VoteError && e.code === 'gone'
    error.value = (e as Error).message
    step.value = 'error'
  }
}
async function iAm(w: Who) {
  who.value = w
  keep()
  await load()
  if (left.value.length && step.value === 'mine') start(left.value)
}
function switchWho() {
  who.value = null
  Object.keys(dirty).forEach(k => delete dirty[k])
  keep()
  void load()
}

// ---- 投 ----
const cards = ref<VotePlace[]>([])
const start = (list: VotePlace[]) => { error.value = ''; added.value = ''; cards.value = [...list] }
function pick(id: string, p: Pick) { picks[id] = dirty[id] = p; keep() }
function star(id: string) {
  if (picks[id] === 'must') return pick(id, 'love')
  for (const [k, v] of Object.entries(picks)) if (v === 'must') pick(k, 'love')
  pick(id, 'must')
}
async function send(leaving = false) {
  const now = { ...dirty }
  if (!who.value || !Object.keys(now).length) return
  const r = await sendVotes(code, who.value, now, leaving)
  // 送的時候又改了的，留著下次送
  for (const [k, v] of Object.entries(now)) if (dirty[k] === v) delete dirty[k]
  who.value = { who: r.me }
  keep()
}
async function finish() {
  cards.value = []
  error.value = ''
  try { await send() } catch (e) { error.value = `票還沒送出去：${(e as Error).message}` }
}
// 投到一半就切走：先把投過的送出去
const onHide = () => { if (document.hidden) void send(true).catch(() => {}) }

// ---- 我也想去別的地方 ----
const adding = ref(false), place = ref(''), added = ref(''), input = ref<HTMLInputElement | null>(null)
async function openAdd() { adding.value = true; added.value = ''; await nextTick(); input.value?.focus() }
async function add() {
  const name = place.value.trim()
  if (!name || busy.value || !who.value) return
  busy.value = true
  error.value = ''
  try {
    const r = await sendPlace(code, who.value, name)
    page.value!.places.push({ ...r, desc: '', where: '', highlights: [], tips: '', by: myName.value })
    // 自己提的當然想去
    pick(r.id, 'love')
    added.value = r.name
    place.value = ''
    adding.value = false
    await send()
  } catch (e) { error.value = (e as Error).message } finally { busy.value = false }
}

onMounted(() => {
  // 沒帶連結就打開的（例如從使用說明）：去自己的攻略
  if (!code) return void router.replace('/guides')
  document.addEventListener('visibilitychange', onHide)
  // 這趟已經在這支手機的 App 裡：直接到攻略頁投，不用再選名字
  const tripId = code.split('.')[0], list = useTripListStore()
  if (tripId && list.trips.some(t => t.id === tripId && t.cloud)) {
    list.setActiveTrip(tripId)
    useTripStore().loadData(tripId)
    void router.replace({ path: '/guides', query: { vote: '1' } })
    return
  }
  recall()
  void load()
})
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onHide))
</script>

<style scoped>
.btn { margin-top: 10px; width: 100%; min-height: 54px; padding: 8px 16px; border-radius: 17px; background: #E6B422; font-size: 17px; font-weight: 900; }
.btn.is-soft { background: #F3ECDA; }
.btn:disabled { opacity: .5; }
.in { display: block; width: 100%; height: 54px; margin-top: 8px; padding: 0 14px; border: 2px solid #2E2C29; border-radius: 16px; background: #fff; font-size: 17px; font-weight: 400; }
</style>
