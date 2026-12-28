<template>
  <!-- 十幾秒的開場短片，看完接著是任務簡報 -->
  <div class="flex flex-col gap-3">
    <div class="flex items-center"><h2 class="flex-1 text-xl font-black">{{ film.title }}</h2><SoundButton /></div>
    <PhoneNeed kind="table" note="一起看，有聲音" />
    <div class="film"><svg :key="i" viewBox="0 0 330 280" preserveAspectRatio="xMidYMid slice" role="img" :aria-label="text" v-html="scenes[i][0]()"></svg></div>
    <div class="dots"><i v-for="k in 3" :key="k" :class="k - 1 < i || end ? 'full' : k - 1 === i ? 'run' : ''"></i></div>
    <template v-if="end">
      <h3 class="text-xl font-black">{{ fill(brief.who) }}</h3>
      <p v-for="t in brief.tx" :key="t" class="leading-relaxed">{{ fill(t) }}</p>
      <div v-if="cast.length" class="grid gap-2" :class="s?.crime ? 'grid-cols-2' : 'grid-cols-3'" data-test="film-cast"><div v-for="r in cast" :key="r.n" class="rounded-2xl bg-[#F3ECDA] px-1 py-2 text-center text-[15px] leading-tight"><i class="block [&_svg]:h-[78px] [&_svg]:w-full" v-html="r.art"></i>{{ r.n }}<b class="block truncate">{{ r.who || '明天才到' }}</b><span v-if="r.see" class="block mt-1 px-1 text-left leading-snug">{{ r.see }}</span></div></div>
      <p class="rounded-2xl bg-[#FBF0CB] px-4 py-2.5"><small class="block text-[13px] text-[#A5312A]">今天的目標</small>{{ fill(brief.go) }}</p>
      <HowToWin v-if="!hasTasks(day)" :day="day" />
      <button type="button" class="btn" data-test="secret-film-go" @click="emit('done')">{{ again ? '看完了' : '接下任務' }}</button>
      <button type="button" class="btn line" @click="replay">再看一次短片</button>
    </template>
    <template v-else>
      <p class="text-lg leading-snug min-h-[76px]" aria-live="polite">{{ text }}</p>
      <button type="button" class="btn line" data-test="secret-film-skip" @click="finish">略過短片</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { inCity } from '../../services/secret'
import { fillN, hasTasks, storyOf, type SecretDay } from '../../utils/secret'
import { scriptOf } from '../../utils/secretScript'
import HowToWin from './HowToWin.vue'
import PhoneNeed from './PhoneNeed.vue'
import SoundButton from './SoundButton.vue'
import { BRIEF, FILMS, SCENE_SEC } from './films'
import { roleArt } from './scriptArt'
import { playMusic } from './sound'

const props = defineProps<{ day: SecretDay; again?: boolean }>()
const emit = defineEmits<{ done: [] }>()
const story = storyOf(props.day), film = FILMS[story], brief = BRIEF[story], s = props.day.mode === 'script' ? scriptOf(props.day) : undefined
/** 劇本的人數是固定的，短片演角色；其他的演今天有幾個人 */
const n = s ? s.roles.length : props.day.players.length, scenes = film.scenes(n)
const fill = (t: string) => inCity(fillN(t, n))
const cast = (s?.roles || []).map((r, i) => ({ n: r.n, see: r.see, who: props.day.names[props.day.players[i]] || '', art: roleArt(s!.id, i) }))
const i = ref(0), end = ref(false)
const text = computed(() => fill(scenes[i.value][1]))
let timer = 0
const next = () => { timer = window.setTimeout(() => { if (i.value < 2) { i.value++; next() } else end.value = true }, SCENE_SEC * 1000) }
const finish = () => { clearTimeout(timer); i.value = 2; end.value = true }
const replay = () => { clearTimeout(timer); i.value = 0; end.value = false; next() }
onMounted(() => { playMusic(story); next() })
onBeforeUnmount(() => { clearTimeout(timer); playMusic('') })
</script>
