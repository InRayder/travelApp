<template>
  <!-- 劇本殺第二天中午：先押第一題的答案，押中晚上多一顆星 -->
  <section v-if="open || mine !== undefined" class="rounded-[18px] bg-[#EFE3F5] px-4 py-3 grid gap-2" data-test="secret-bet">
    <h3 class="font-black text-[#6A3F85]">先押一次答案</h3>
    <p class="text-[15px]">{{ open ? '別跟大家說你押什麼。押中的話，晚上多 1 顆星。最後一封信打開後就不能押了。' : '押好了，晚上揭曉。' }}</p>
    <FacePick v-if="onePhone && open" v-model="who" :people="playersOf(day)" label="換誰押" />
    <p v-if="mine !== undefined && open" class="font-bold" data-test="bet-done">{{ onePhone ? day.names[who] : '你' }}押好了</p>
    <button v-else-if="open" type="button" class="btn" data-test="bet-open" @click="show = true">{{ onePhone ? `${day.names[who]}來押` : '我要押' }}</button>
    <SheetOver v-if="show" title="先押一次答案" :sec="60" @close="shut">
      <p class="text-lg font-black">{{ q.t }}</p>
      <p v-if="bad" class="rounded-2xl bg-white/10 px-4 py-2.5">你早就知道答案，假裝押一個就好，不會算星星。</p>
      <div class="opt text-[#2E2C29]"><button v-for="(o, i) in q.o" :key="o" type="button" :aria-pressed="pick === i" :data-test="`bet-${i}`" @click="pick = i">{{ o }}</button></div>
      <button type="button" class="btn" :disabled="pick === undefined || busy" data-test="bet-ok" @click="send">押這個，不能改</button>
    </SheetOver>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { boxOn, onePhone, placeBet, secret } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { betOpen, roleAt, scriptOf } from '../../utils/secretScript'
import FacePick from './FacePick.vue'
import SheetOver from './SheetOver.vue'
import { playersOf } from './players'
import { asks } from './story'
import { useAct } from './useAct'

const props = defineProps<{ day: SecretDay }>()
const { busy, run } = useAct()
const who = ref(onePhone.value ? props.day.players[0] : secret.uid), show = ref(false), pick = ref<number>()
const open = computed(() => betOpen(props.day)), q = computed(() => asks(props.day)[0])
const mine = computed(() => props.day.mode === 'script' ? boxOn(props.day.date).votes[who.value]?.bet : undefined)
const bad = computed(() => roleAt(props.day, who.value) === scriptOf(props.day).bad)
const shut = () => { show.value = false; pick.value = undefined }
const send = async () => { if (await run(() => placeBet(props.day.date, who.value, pick.value!))) shut() }
</script>
