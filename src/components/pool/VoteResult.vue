<template>
  <!-- 看結果、決定去哪幾個、排哪一天。勾什麼只看票，不用 AI -->
  <div class="fixed inset-0 flex justify-center sm:items-center bg-black/40 text-[#2E2C29]" :style="{ zIndex }" @click.self="emit('close')" @keydown.esc="emit('close')">
    <div ref="panel" role="dialog" aria-modal="true" :aria-label="step === 'pick' ? '去哪幾個' : '排哪一天'" tabindex="-1" class="w-full sm:max-w-[520px] h-full sm:h-[min(820px,92dvh)] flex flex-col bg-[#FDFCF6] sm:rounded-3xl overflow-hidden outline-none" data-test="vote-result">
      <header class="flex items-start gap-3 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-2">
        <button type="button" class="w-11 h-11 shrink-0 rounded-[14px] bg-[#F3ECDA] text-lg" :aria-label="step === 'pick' ? '回清單' : '回結果'" data-test="result-back" @click="step === 'pick' ? emit('close') : step = 'pick'"><font-awesome-icon icon="fa-solid fa-arrow-left" /></button>
        <div class="min-w-0"><h2 class="text-2xl leading-tight font-black">{{ step === 'pick' ? '去哪幾個？' : '排哪一天？' }}</h2><p class="text-[14px] text-[#625C52]" data-test="result-sub">{{ sub }}</p></div>
      </header>

      <div class="flex-1 min-h-0 overflow-y-auto px-4 pb-4">
        <template v-if="step === 'pick'">
          <p v-if="!chosen.length" class="note is-warn">{{ edit ? '還沒有選。勾幾個你們要去的。' : '還沒有大家都想去的。' }}</p>
          <div v-else-if="sad.length" class="note is-warn" data-test="result-sad">{{ sad.map(s => s.voter.name).join('、') }}想去的都沒選到。<button v-if="edit" type="button" class="min-h-11 block underline font-black" data-test="result-add" @click="toggle(sad[0].add.poolId)">加上{{ sad[0].add.key }}</button></div>
          <p v-else-if="everyone" class="note">選這 {{ chosen.length }} 個，{{ waiting.length ? '投過的人' : '每個人' }}都有想去的</p>

          <section v-for="s in groups" :key="s.id" class="mt-4" :data-test="`group-${s.id}`">
            <h3 class="font-black">{{ s.title }}<span v-if="s.note" class="ml-2 text-[14px] font-normal text-[#625C52]">{{ s.note }}</span></h3>
            <component :is="edit ? 'button' : 'div'" v-for="g in s.list" :key="g.key" v-bind="edit ? { type: 'button', role: 'checkbox', 'aria-checked': on(g) } : {}" class="w-full py-2.5 flex items-center gap-3 text-left border-b-[1.5px] border-[#EAE3D0]" data-test="result-row" @click="edit && toggle(g.poolId)">
              <GuideThumb :guide="g.guide" class="w-[58px] h-[58px] shrink-0 rounded-2xl text-2xl" />
              <span class="flex-1 min-w-0"><b class="block text-[17px] leading-snug break-words">{{ g.key }}</b><span class="min-h-[26px] flex flex-wrap items-center gap-x-2 text-[14px] text-[#625C52]"><VoterFaces :poolId="g.poolId" />{{ line(g) }}</span></span>
              <span v-if="edit" class="w-8 h-8 shrink-0 rounded-[11px] border-2 grid place-items-center text-white" :class="on(g) ? 'bg-[#2F6B33] border-[#2F6B33]' : 'border-[#9A917C]'"><font-awesome-icon v-if="on(g)" icon="fa-solid fa-check" /></span>
            </component>
            <button v-if="edit && s.id === 'talk' && s.list.length > 1" type="button" class="mt-3 w-full min-h-12 rounded-2xl bg-[#F3ECDA] font-black" data-test="result-lot" @click="draw">喬不定，讓阿琵抽一個</button>
          </section>
        </template>

        <template v-else>
          <div v-for="g in chosen" :key="g.key" class="py-2.5 border-b-[1.5px] border-[#EAE3D0]" data-test="day-row">
            <div class="flex items-center gap-3">
              <GuideThumb :guide="g.guide" class="w-[58px] h-[58px] shrink-0 rounded-2xl text-2xl" />
              <span class="flex-1 min-w-0"><b class="block text-[17px] leading-snug break-words">{{ g.key }}</b><span class="block text-[14px] text-[#625C52]">{{ why(g) }}</span></span>
            </div>
            <select :value="dayOf(g)" class="mt-2 w-full h-12 px-3 rounded-[14px] bg-[#FBE7A8] text-base font-black tabular-nums" :aria-label="`${g.key}排哪天`" data-test="day-pick" @change="days[g.key] = Number(($event.target as HTMLSelectElement).value)"><option v-for="(d, i) in store.days" :key="i" :value="i">{{ dateText(d.dateStr) }}{{ areas[i] ? ` ${areas[i]}` : '' }}</option></select>
          </div>
          <p class="mt-3.5 text-[15px] text-[#625C52]">順不順路是照直線距離比的，實際車程可能不同。沒選到的會留在攻略，票也還在。</p>
        </template>
      </div>

      <footer v-if="edit" class="px-4 pt-2.5 pb-[max(16px,env(safe-area-inset-bottom))]">
        <p v-if="step === 'days' && !store.days.length" class="mb-2 text-[15px]">行程還沒有任何一天，先到行程頁加上日期再排。</p>
        <button v-if="step === 'pick'" type="button" class="w-full min-h-[54px] rounded-[17px] bg-[#E6B422] text-[17px] font-black disabled:opacity-45" :disabled="!chosen.length" data-test="result-next" @click="step = 'days'">就去這 {{ chosen.length }} 個</button>
        <button v-else type="button" class="w-full min-h-[54px] rounded-[17px] bg-[#E6B422] text-[17px] font-black disabled:opacity-45" :disabled="!store.days.length" data-test="result-done" @click="finish">排進行程，告訴大家</button>
      </footer>
      <footer v-else class="px-4 pt-2.5 pb-[max(16px,env(safe-area-inset-bottom))] text-center text-[15px] text-[#625C52]">要去哪幾個，由能編輯行程的旅伴決定。</footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import type { GuideItem } from '../../composables/useGuidePlan'
import { useVoteRound } from '../../composables/useVoteRound'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { shareText } from '../../services/aiInviteLink'
import { dateText, dayArea } from '../../utils/dayLabel'
import { ON_WAY_KM, nearDays } from '../../utils/guidePlan'
import { kmText } from '../../utils/routeOrder'
import { needTalk } from '../../utils/voteResult'
import GuideThumb from '../phone/guides/GuideThumb.vue'
import VoterFaces from '../phone/guides/VoterFaces.vue'

const emit = defineEmits<{ close: []; decided: [] }>()
const { store, open, waiting, voters, picksOf, auto, missing, decide, say, tallyOf } = useVoteRound()
const { zIndex } = useDynamicZIndex(ref(true))
const panel = ref<HTMLElement | null>(null)
onMounted(() => nextTick(() => panel.value?.focus({ preventScroll: true })))

const step = ref<'pick' | 'days'>('pick'), edit = computed(() => store.canEditTrip)
/** 自己勾過的以自己的為準，其他照票數（有人剛投完會跟著變） */
const mine = reactive<Record<string, boolean>>({})
const on = (g: GuideItem) => mine[g.poolId] ?? auto(g)
const toggle = (id: string) => { const g = open.value.find(x => x.poolId === id); if (g) mine[id] = !on(g) }
const chosen = computed(() => open.value.filter(on))
const sad = computed(() => missing(chosen.value.map(g => g.poolId)))
const everyone = computed(() => voters.value.some(v => open.value.some(g => picksOf(v.id)[g.poolId])))

const groups = computed(() => {
  const all = voters.value.map(v => picksOf(v.id)), rest = open.value.filter(g => !on(g)), talk = rest.filter(g => needTalk(g.poolId, all))
  return [
    { id: 'go', title: '就去這些', note: '', list: chosen.value },
    { id: 'talk', title: '聊一下', note: '意見還不一致', list: talk },
    { id: 'few', title: '比較少人想去', note: '', list: rest.filter(g => !talk.includes(g)) },
  ].filter(s => s.list.length)
})
const sub = computed(() => {
  if (step.value === 'days') return '先放在最順路的那天，可以改'
  const n = waiting.value.map(v => v.name)
  return !n.length ? `${voters.value.length} 個人都投完了` : `${n.length > 3 ? `${n.length} 個人` : n.join('、')}還沒投完，之後還會變`
})
const line = (g: GuideItem) => {
  const t = tallyOf(g.poolId)
  return t.no.length ? `${t.no.join('、')}不想去` : t.voters.length ? `${t.voters.length} 人想去` : '沒有人特別想去'
}
function draw() {
  const list = groups.value.find(s => s.id === 'talk')?.list || [], g = list[Math.floor(Math.random() * list.length)]
  if (!g) return
  mine[g.poolId] = true
  say(`阿琵抽到${g.key}`)
}

// ---- 排哪一天 ----
const days = reactive<Record<string, number>>({})
const areas = computed(() => store.days.map(d => dayArea(d)))
/** 不知道位置的先放站最少的那天 */
const emptiest = computed(() => store.days.reduce((a, d, i) => d.events.length < store.days[a].events.length ? i : a, 0))
const dayOf = (g: GuideItem) => days[g.key] ?? g.near?.day ?? emptiest.value
const why = (g: GuideItem) => {
  const n = nearDays(g.point, store.days)[dayOf(g)]
  if (!g.point) return '還不知道位置，先放站最少的那天'
  return n?.event && n.km !== null ? `${n.km < ON_WAY_KM ? '順路，' : ''}離「${n.event.title}」${kmText(n.km)}` : '這天還沒有地點可以比遠近'
}
async function finish() {
  const put = decide(chosen.value.map(g => ({ key: g.key, day: dayOf(g) })))
  if (!put) return
  const text = `「${store.title || '這趟旅行'}」決定了！去${put.map(p => `${p.name}（${p.date}）`).join('、')}`
  emit('decided')
  // 取消分享也沒關係，行程已經排好了
  const how = await shareText('決定好了', text).catch(() => 'cancelled')
  if (how === 'copied') say('排好了，要說的話也複製好了，貼到群組就行')
}
</script>

<style scoped>
.note { border-radius: 16px; padding: 10px 14px; background: #DDEBD8; color: #234F27; font-weight: 700; font-size: 15px; }
.note.is-warn { background: #FBE3DC; color: #7E2A18; }
</style>
