<template>
  <div class="flex flex-col gap-3">
    <div class="flex items-center"><h2 class="flex-1 text-2xl font-black">{{ end.title }}</h2><SoundButton /></div>
    <div class="film"><svg :key="k" viewBox="0 0 330 280" preserveAspectRatio="xMidYMid slice" role="img" :aria-label="text" v-html="art"></svg></div>
    <p class="text-lg leading-snug">{{ text }}</p>
    <button type="button" class="btn" data-test="secret-end-go" @click="emit('done')">{{ again ? '看完了' : '算星星' }}</button>
    <button type="button" class="btn line" @click="k++">再看一次</button>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { inCity } from '../../services/secret'
import { fillN, type SecretDay } from '../../utils/secret'
import { scriptOf } from '../../utils/secretScript'
import SoundButton from './SoundButton.vue'
import { storyFor } from './films'
import { hero, won as wonOn } from './outcome'
import { playMusic } from './sound'

const props = defineProps<{ day: SecretDay; again?: boolean }>()
const emit = defineEmits<{ done: [] }>()
const k = ref(0)
const won = wonOn(props.day), n = props.day.mode === 'script' ? scriptOf(props.day).roles.length : props.day.players.length
const end = storyFor(props.day).end(won, n, hero(props.day)), text = inCity(fillN(end.text, n))
const art = computed(() => (k.value, end.draw()))
const play = () => { playMusic(''); playMusic(won ? 'win' : 'lose') }
watch(k, play)
onMounted(play)
onBeforeUnmount(() => playMusic(''))
</script>
