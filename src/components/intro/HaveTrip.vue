<template>
  <!-- 第一個畫面的「已經有行程了」：朋友給的連結，或以前用過、換了手機 -->
  <div class="fs-have" role="dialog" aria-modal="true" aria-labelledby="have-title" data-test="have-trip" @click.self="emit('close')" @keydown.esc.stop="emit('close')">
    <div>
      <h2 id="have-title">已經有行程了</h2>
      <h3>朋友傳連結給我</h3>
      <p>直接點他傳的連結就好，或貼在這裡。</p>
      <form @submit.prevent="open">
        <input v-model="text" type="text" autocomplete="off" placeholder="貼上連結" aria-label="朋友傳的連結" data-test="have-link" />
        <button type="submit" :disabled="!text.trim()" data-test="have-open">打開</button>
      </form>
      <p v-if="bad" class="fs-bad" role="alert">這不是 Easy Trip 的連結，請朋友再傳一次。</p>
      <h3>我以前用過</h3>
      <p>{{ auth.isSignedIn ? '已登入。以前的行程會自動打開；沒有的話，按「回上一頁」開始排。' : '換了手機也一樣，登入後行程就會回來。' }}</p>
      <p v-if="auth.error" class="fs-bad" role="alert">{{ auth.error }}</p>
      <button v-if="!auth.isSignedIn" type="button" class="fs-login" :disabled="auth.busy" data-test="have-login" @click="auth.signInWithGoogle()">{{ auth.busy ? '登入中…' : '用 Google 登入' }}</button>
      <LoginTerms v-if="!auth.isSignedIn" />
      <button type="button" class="fs-back" data-test="have-close" @click="emit('close')">回上一頁</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { friendLink } from '../../services/firstRun'
import { useAuthStore } from '../../stores/auth'
import LoginTerms from '../LoginTerms.vue'

const emit = defineEmits<{ close: [] }>()
const auth = useAuthStore()
const text = ref(''), bad = ref(false)
/** 跟點連結進來走同一條路 */
function open() {
  const to = friendLink(text.value)
  bad.value = !to
  if (to) location.assign(to)
}
</script>
