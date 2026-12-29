<template>
  <!-- 今天頁的一條：沒開祕密行動就完全不出現 -->
  <div v-if="show" class="sg" data-test="secret-strip">
    <SecretJoin v-if="askedToJoin" />
    <RouterLink v-else :to="alone ? '/secret?solo=1' : freshLong && !act ? '/secret?long=1' : '/secret'" class="night rounded-[18px] min-h-[60px] px-4 py-2 flex items-center gap-3">
      <i class="w-9 shrink-0" v-html="SEALED"></i><span class="flex-1 min-w-0"><b class="block">祕密行動</b><span class="block text-[13px] opacity-85 truncate">{{ line }}</span></span>
      <span v-if="button" class="shrink-0 h-10 px-3.5 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold flex items-center">{{ button }}</span><font-awesome-icon v-else icon="fa-solid fa-chevron-right" class="text-xs" />
    </RouterLink>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { askedToJoin, isPlayer, isSeen, secret, secretOn, secretToday, stopsOn } from '../../services/secret'
import { bookOf, longFresh, longNow } from '../../services/longGame'
import { soloAct, soloAlone, soloGame } from '../../services/solo'
import { actual } from '../../services/actual'
import { localIsoDate } from '../../utils/today'
import { answers, canSettle, dayTitle, dueLetters, hasBoard } from '../../utils/secret'
import { waitsFor } from '../../utils/secretCrime'
import { goesOn } from '../../utils/secretScript'
import SecretJoin from './SecretJoin.vue'
import { SEALED } from './art'
import './secret.css'

const props = defineProps<{ now: Date }>()
const at = computed(() => secretToday(props.now)), day = computed(() => at.value ? secret.days[at.value.date] : undefined)
const show = computed(() => secretOn.value && (askedToJoin.value || !!at.value || freshLong.value || !!soloDo.value))
const freshLong = computed(() => longFresh(props.now))
const playing = computed(() => !!day.value && isPlayer(day.value))
/** 昨天的旅人要做什麼。只有一個人，或今天沒玩別的，才在這一條提 */
const soloDo = computed(() => soloAct(props.now)), alone = computed(() => !!soloDo.value && !freshLong.value && (soloAlone.value || (!!soloGame.value && !day.value)))
/** 長篇有新的：每天的遊戲沒有要做的事，才提長篇 */
const act = computed(() => dayAct.value === '開始' && freshLong.value ? '' : dayAct.value), button = computed(() => alone.value ? soloDo.value : act.value || (freshLong.value ? '長篇有新的' : ''))
const dayAct = computed(() => {
  const d = day.value
  if (!d) return secret.kind === 'demo' ? '試玩' : '開始'
  if (!playing.value) return ''
  if (d.phase === 'reveal') return '揭曉中'
  if (d.phase === 'done') return goesOn(d) || isSeen(d.date, 'end') ? '' : '看結局'
  if (d.shown.includes('v') && d.mode === 'bomb' && !d.boom?.w) return '拆彈'
  if (d.shown.includes('v')) return d.voted.includes(secret.uid) || !answers(d, secret.uid) ? '' : d.mode === 'pin' ? '輸入 PIN' : hasBoard(d) ? '作答' : '投票'
  if (waitsFor(d, secret.uid).length) return '有人問你'
  if (d.letters.some(l => d.shown.includes(l.id) && !isSeen(d.date, l.id)) || dueLetters(d, [], { now: props.now }).length) return '有信'
  if (secret.kind !== 'demo' && canSettle(d, stopsOn(d.date).map(s => s.id), id => actual.stops[id]?.s === 'visited', localIsoDate(props.now), props.now)) return '結算'
  return ''
})
const longBook = computed(() => longNow.value && bookOf(longNow.value.g))
const line = computed(() => {
  const d = day.value
  if (alone.value) return soloGame.value ? '昨天的旅人' : '一個人也能玩：昨天的旅人'
  if (freshLong.value && !act.value) return `長篇「${longBook.value?.t || ''}」`
  if (!d) return '今天還沒開始，選一種玩法'
  if (!playing.value) return `今天是${d.players.map(u => d.names[u]).join('、')}在玩`
  return d.phase === 'done' ? '今天結算完了' : `${dayTitle(d)}，打開了 ${d.letters.filter(l => d.shown.includes(l.id)).length} / ${d.letters.length} 封信`
})
</script>
