<template>
  <!-- 十幾秒的開場短片，看完接著是任務簡報 -->
  <div class="flex flex-col gap-3">
    <div class="flex items-center"><h2 class="flex-1 text-xl font-black">{{ film.title }}</h2><SoundButton /></div>
    <PhoneNeed kind="table" note="一起看，有聲音" />
    <div class="film"><svg :key="i" viewBox="0 0 330 280" preserveAspectRatio="xMidYMid slice" role="img" :aria-label="text" v-html="scenes[i][0]()"></svg></div>
    <div class="dots"><i v-for="k in 3" :key="k" :class="k - 1 < i || end ? 'full' : k - 1 === i ? 'run' : ''"></i></div>
    <template v-if="end">
      <h3 class="text-xl font-black">{{ fillN(brief.who, n) }}</h3>
      <p v-for="t in brief.tx" :key="t" class="leading-relaxed">{{ fillN(t, n) }}</p>
      <p class="rounded-2xl bg-[#FBF0CB] px-4 py-2.5"><small class="block text-[13px] text-[#A5312A]">今天的目標</small>{{ brief.go }}</p>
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
import { fillN, type SecretMode } from '../../utils/secret'
import PhoneNeed from './PhoneNeed.vue'
import SoundButton from './SoundButton.vue'
import { BRIEF, FILMS, SCENE_SEC } from './films'
import { playMusic } from './sound'

const props = defineProps<{ mode: SecretMode; n: number; again?: boolean }>()
const emit = defineEmits<{ done: [] }>()
const film = FILMS[props.mode], brief = BRIEF[props.mode], scenes = film.scenes(props.n)
const i = ref(0), end = ref(false)
const text = computed(() => fillN(scenes[i.value][1], props.n))
let timer = 0
const next = () => { timer = window.setTimeout(() => { if (i.value < 2) { i.value++; next() } else end.value = true }, SCENE_SEC * 1000) }
const finish = () => { clearTimeout(timer); i.value = 2; end.value = true }
const replay = () => { clearTimeout(timer); i.value = 0; end.value = false; next() }
onMounted(() => { playMusic(props.mode); next() })
onBeforeUnmount(() => { clearTimeout(timer); playMusic('') })
</script>
