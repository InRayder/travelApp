<template>
  <!-- 三幕開場 -->
  <div class="flex flex-col gap-3" data-test="solo-film">
    <div class="flex items-center"><h2 class="flex-1 text-xl font-black">昨天的旅人</h2><SoundButton /></div>
    <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的圖 -->
    <div class="film"><svg :key="i" viewBox="0 0 330 280" preserveAspectRatio="xMidYMid slice" role="img" :aria-label="SOLO_FILM[i][1]" v-html="SOLO_FILM[i][0]()"></svg></div>
    <div class="dots"><i v-for="k in 3" :key="k" :class="k - 1 <= i ? 'full' : ''"></i></div>
    <p class="text-xl leading-snug min-h-[84px]" aria-live="polite">{{ SOLO_FILM[i][1] }}</p>
    <button type="button" class="btn" data-test="solo-film-next" @click="i < 2 ? i++ : emit('done')">{{ i < 2 ? '下一幕' : again ? '看完了' : '出發' }}</button>
    <button v-if="i < 2" type="button" class="btn line" data-test="solo-film-skip" @click="emit('done')">略過</button><button v-else type="button" class="btn line" @click="i = 0">再看一次</button>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import SoundButton from '../SoundButton.vue'
import { playMusic } from '../sound'
import { SOLO_FILM } from './soloArt'

defineProps<{ again?: boolean }>()
const emit = defineEmits<{ done: [] }>()
const i = ref(0)
onMounted(() => playMusic('solo'))
onBeforeUnmount(() => playMusic(''))
</script>
