<template>
  <!-- 最後一晚：見到面，寫一封信給下一次旅行的自己 -->
  <div class="flex flex-col gap-3 text-center" data-test="solo-meet">
    <template v-if="!sent">
      <h2 class="text-2xl font-black">最後一晚，他來了</h2>
      <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的圖 -->
      <div class="solo-scene" v-html="soloScene(g, true)"></div>
      <div class="paperbox"><p>這幾天有你走在後面，我好像也不是一個人。</p><p>換你寫了。寫給下一次出發的自己吧，我幫你送。</p></div>
      <textarea v-model="text" maxlength="200" rows="4" aria-label="寫給下一次旅行的自己" placeholder="寫給下一次旅行的自己" class="rounded-xl bg-white text-[#2E2C29] px-3.5 py-3 text-lg" data-test="solo-bye"></textarea>
      <button type="button" class="btn" :disabled="!text.trim()" data-test="solo-send" @click="send(text)">封起來，請他送</button>
      <button type="button" class="btn line" data-test="solo-nosend" @click="send('')">這次不寫</button>
    </template>
    <template v-else>
      <h2 class="text-2xl font-black">{{ wrote ? '寄出去了' : '再見' }}</h2>
      <SoloWho :on="g.on" meet class="h-[260px]" />
      <p class="text-xl leading-snug">他{{ wrote ? '把你的信收進背包，' : '' }}揮揮手，往下一個地方走了。</p>
      <p v-if="wrote" class="text-[15px] opacity-80">{{ secret.kind === 'demo' ? '真的玩時，下一趟開始玩的那天，這封信會送到你手上。' : '下一趟再玩「昨天的旅人」，這封信會第一個送到。信只存在這支手機。' }}</p>
      <button type="button" class="btn" data-test="solo-gift" @click="emit('done')">他留了東西給你</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { secret } from '../../../services/secret'
import type { SoloGame } from '../../../utils/solo'
import { beep } from '../sound'
import SoloWho from './SoloWho.vue'
import { soloScene } from './soloArt'

defineProps<{ g: SoloGame }>()
const emit = defineEmits<{ meet: [text: string]; done: [] }>()
const text = ref(''), sent = ref(false), wrote = ref(false)
function send(t: string) {
  wrote.value = !!t.trim()
  sent.value = true
  emit('meet', t)
  ;[784, 988, 1175].forEach((h, i) => setTimeout(() => beep(h, .4), i * 140))
}
</script>
