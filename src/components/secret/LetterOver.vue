<template>
  <!-- 拆信封：掛在 App.vue，在哪一頁按「到了」都跳得出來 -->
  <div v-if="letter && day" ref="panel" class="sg over letter" :class="{ seen }" :style="{ zIndex }" role="dialog" aria-modal="true" aria-label="祕密行動的信" tabindex="-1" data-test="secret-letter" @keydown.esc="shut">
    <div class="flex items-center gap-2"><PhoneNeed class="flex-1" :kind="onePhone ? 'table' : 'own'" :note="onePhone ? '大家一起看' : '其他人的手機也會打開'" /><SoundButton /></div>
    <h2 class="text-2xl font-black">{{ letter.k === 'event' ? '突發事件！' : `第 ${letterNo(day, letter.id)} 封信` }}</h2>
    <p v-if="!seen">點一下蠟封打開</p>
    <div class="desk">
      <button type="button" class="env" :aria-label="seen ? '信' : '打開信封'" data-test="secret-unseal" @click="unseal">
        <span class="back" v-html="envBack"></span><span class="flap" v-html="envFlap"></span>
        <span class="paper" :class="{ many: lines.length > 3 }"><small>{{ { clue: '線索', game: '關卡', event: '突發事件' }[letter.k] }}</small>
          <template v-if="letter.k === 'clue'"><span v-if="!lines.length">信還在路上，等一下…</span><span v-else-if="day.mode === 'script'">{{ day.from ? '撿到別人的本子' : letter.id === '4' ? '最後的文件到了' : '新的一章到了' }}</span><span v-else-if="day.mode === 'case' && wit < 0">{{ lines[0] }}</span><span v-else-if="day.mode === 'case'">{{ witName(day, wit) }}的證詞</span><span v-else-if="day.mode === 'all'">{{ letter.id === '0' ? '任務是哪一類' : '任務的關鍵字' }}</span><span v-for="l in lines" v-else :key="l" class="block">{{ l }}</span></template>
          <template v-else-if="letter.k === 'game'">玩一個小遊戲<br>贏的人{{ day.mode === 'script' ? crimeOf(day) ? '還能多逼問一句' : '還能拿到線索' : '可以敲蛋' }}</template>
          <template v-else>{{ event?.n }}</template>
        </span>
        <span class="pocket" v-html="envPocket"></span><span class="seal" v-html="seal"></span>
      </button>
    </div>
    <p v-if="letter.k === 'clue' && day.mode === 'all'" class="late leading-relaxed">{{ lines.join('') }}</p>
    <div v-if="letter.k === 'clue' && (day.mode === 'case' || day.mode === 'script')" class="late rounded-2xl bg-white/10 px-4 py-3 text-left leading-relaxed" data-test="letter-story">
      <template v-if="day.mode === 'script'"><p v-for="l in lines" :key="l">{{ l }}</p><p class="mt-1 text-sm opacity-85">{{ crimeOf(day) ? letter.id === '4' ? '這是最後兩件東西。撿到的人打開「我的本子」，開會以前都能拿去問人。' : '本子只有自己看得到。撿到東西的人，也在「我的本子」裡拿去問人。' : day.from ? `到「我的本子」看，只有撿到的人看得到。晚上開會前，全部攤開給大家看。${letter.id === '2' && betOpen(day) ? '另外，「今天」頁可以先押一次答案了。' : ''}` : letter.id === '4' ? '線索到齊了，每人多一句可以貼到案件板。' : '本子只有自己看得到，文件在「案件板」大家都能看。' }}</p></template>
      <template v-else-if="wit >= 0"><p>請{{ witName(day, wit) }}{{ day.names[day.wit?.[wit] || ''] ? '照著念給大家聽' : '說，大家一起看' }}：</p><p v-for="l in lines" :key="l">「{{ l }}」</p></template>
      <p v-else>{{ keep }}</p>
    </div>
    <p v-if="letter.k === 'game' && day.mode === 'pin'" class="late leading-relaxed">從現在開始，可以找一個人對暗號、對票根。到「祕密行動」的「今天」看怎麼做。</p>
    <p v-if="event" class="late leading-relaxed">{{ fillN(event.t, day.players.length) }}</p>
    <div class="late grid gap-2">
      <button v-if="letter.k === 'game'" type="button" class="btn" data-test="secret-letter-play" @click="play">現在玩</button>
      <button type="button" class="btn" :class="letter.k === 'game' ? 'line' : ''" data-test="secret-letter-shut" @click="shut">{{ letter.k === 'game' ? '等一下再玩' : '收好' }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useDynamicZIndex } from '../../composables/useZIndex'
import { EVENTS } from '../../data/secretTasks'
import { clueLines, letterBox, markSeen, onePhone, secret } from '../../services/secret'
import { fillN, letterNo } from '../../utils/secret'
import { keepers } from '../../utils/secretCase'
import { crimeOf } from '../../utils/secretCrime'
import { betOpen } from '../../utils/secretScript'
import PhoneNeed from './PhoneNeed.vue'
import SoundButton from './SoundButton.vue'
import { envBack, envFlap, envPocket, waxSeal } from './art'
import { ringLetter } from './sound'
import { witName } from './story'
import './secret.css'

const router = useRouter()
const day = computed(() => secret.days[letterBox.date])
const letter = computed(() => day.value?.letters.find(l => l.id === letterBox.queue[0]))
const event = computed(() => letter.value?.k === 'event' ? EVENTS[letter.value.ev!] : undefined)
const lines = computed(() => letter.value?.k === 'clue' ? clueLines(day.value, letter.value.id) : [])
/** 偵探任務：第幾個證人的證詞，不是證詞就是 -1 */
const wit = computed(() => day.value?.mode === 'case' ? ['1', '2'].indexOf(letter.value?.id || '') : -1)
const keeps = computed(() => day.value?.mode === 'case' ? keepers(day.value, letter.value?.id === '0' ? 'pic' : 'photo') : [])
const keep = computed(() => {
  const l = keeps.value, me = !onePhone.value && l.includes(secret.uid), others = l.filter(u => !me || u !== secret.uid).map(u => day.value.names[u]).join('、')
  return `${me ? `${others ? `你和${others}` : '你'}保管，看完說給大家聽。` : `${others}保管，請他看完說給大家聽。`}${onePhone.value ? '到「我的身分」選自己打開。' : me ? '東西在「案件簿」裡。' : ''}`
})
const seen = ref(false), seal = ref(''), panel = ref<HTMLElement | null>(null)
const { zIndex } = useDynamicZIndex(computed(() => !!letter.value))
watch(() => letter.value?.id, async id => {
  seen.value = false
  if (!id) return
  seal.value = waxSeal()
  await nextTick()
  panel.value?.focus({ preventScroll: true })
}, { immediate: true })
const unseal = () => {
  if (seen.value) return
  seen.value = true
  ringLetter()
  markSeen(letterBox.date, letter.value!.id)
}
const shut = () => { if (letter.value) markSeen(letterBox.date, letter.value.id); letterBox.queue = letterBox.queue.slice(1) }
const play = () => { shut(); void router.push({ path: '/secret', query: { play: '1' } }) }
</script>
