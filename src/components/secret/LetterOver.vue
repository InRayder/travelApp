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
          <template v-if="letter.k === 'clue'"><span v-if="!lines.length">信還在路上，等一下…</span><span v-else-if="day.mode === 'all'">{{ letter.id === '0' ? '任務是哪一類' : '任務的關鍵字' }}</span><span v-for="l in lines" v-else :key="l" class="block">{{ l }}</span></template>
          <template v-else-if="letter.k === 'game'">玩一個小遊戲<br>贏的人可以敲蛋</template>
          <template v-else>{{ event?.n }}</template>
        </span>
        <span class="pocket" v-html="envPocket"></span><span class="seal" v-html="seal"></span>
      </button>
    </div>
    <p v-if="letter.k === 'clue' && day.mode === 'all'" class="late leading-relaxed">{{ lines.join('') }}</p>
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
import PhoneNeed from './PhoneNeed.vue'
import SoundButton from './SoundButton.vue'
import { envBack, envFlap, envPocket, waxSeal } from './art'
import { ringLetter } from './sound'
import './secret.css'

const router = useRouter()
const day = computed(() => secret.days[letterBox.date])
const letter = computed(() => day.value?.letters.find(l => l.id === letterBox.queue[0]))
const event = computed(() => letter.value?.k === 'event' ? EVENTS[letter.value.ev!] : undefined)
const lines = computed(() => letter.value?.k === 'clue' ? clueLines(day.value, letter.value.id) : [])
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
