<template>
  <!-- 旅伴打開了祕密行動，問要不要參加 -->
  <section class="box flex flex-col gap-3" data-test="secret-join">
    <h2 class="text-xl font-black">{{ voterName(secret.main!.by) }}想玩祕密行動，要一起嗎？</h2>
    <p>每天早上發祕密任務，走到景點按「到了」就拆信封拿線索，晚上一起揭曉。</p>
    <ul class="pl-5 list-disc text-[15px] text-[#6A645A] leading-relaxed"><li>參加的人拆信封時，旅伴會知道你到了那一站。幾點到不會公開。</li><li>你的任務和投票，揭曉前只有你看得到。</li><li>不參加的話，App 裡不會出現任何祕密行動的畫面。之後想玩，到「設定 → 行程資訊」加入。</li></ul>
    <button type="button" class="btn" :disabled="busy" data-test="secret-join-yes" @click="run(() => joinSecret(true))">我要玩</button>
    <button type="button" class="btn line" :disabled="busy" data-test="secret-join-no" @click="no">不參加</button>
  </section>
</template>

<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { voterName } from '../../services/ideaPool'
import { joinSecret, secret } from '../../services/secret'
import './secret.css'
import { useAct } from './useAct'

const { busy, run } = useAct()
const route = useRoute(), router = useRouter()
const no = async () => { if (await run(() => joinSecret(false)) && route.path === '/secret') void router.replace('/today') }
</script>
