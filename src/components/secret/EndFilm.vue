<template>
  <div class="flex flex-col gap-3">
    <div class="flex items-center"><h2 class="flex-1 text-2xl font-black">{{ end.title }}</h2><SoundButton /></div>
    <div class="film"><svg :key="k" viewBox="0 0 330 280" preserveAspectRatio="xMidYMid slice" role="img" :aria-label="end.text" v-html="art"></svg></div>
    <p class="text-lg leading-snug">{{ end.text }}</p>
    <button type="button" class="btn" data-test="secret-end-go" @click="emit('done')">{{ again ? '看完了' : '算星星' }}</button>
    <button type="button" class="btn line" @click="k++">再看一次</button>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { SecretMode } from '../../utils/secret'
import SoundButton from './SoundButton.vue'
import { ending } from './films'
import { playMusic } from './sound'

const props = defineProps<{ mode: SecretMode; won: boolean; n: number; who: number; again?: boolean }>()
const emit = defineEmits<{ done: [] }>()
const k = ref(0)
const end = computed(() => ending(props.mode, props.won, props.n, props.who))
const art = computed(() => (k.value, end.value.draw()))
const play = () => { playMusic(''); playMusic(props.won ? 'win' : 'lose') }
watch(k, play)
onMounted(play)
onBeforeUnmount(() => playMusic(''))
</script>
