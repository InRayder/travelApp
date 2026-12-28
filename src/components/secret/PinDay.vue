<template>
  <!-- 接頭的白天：對票根；範例行程的旅伴用對話代替當面聊 -->
  <section class="box" data-test="pin-day">
    <h3 class="font-black">找隊友</h3>
    <p class="leading-relaxed">{{ demo ? '真的玩的時候是當面聊。試玩時旅伴不在旁邊，先用下面的對話代替。' : '看起來自然一點，找機會跟每個人單獨聊幾句。你覺得他是隊友，就跟他換 PIN。' }}</p>
    <template v-if="!open"><p class="mt-1.5 text-[15px] text-[#6A645A]">第 {{ letterNo(day, 'g') }} 封信打開後，可以對暗號、對票根。</p></template>
    <template v-else>
      <div class="mt-2 rounded-2xl bg-[#FBF0CB] px-4 py-3">
        <b>對票根</b>
        <p v-if="!pairs.length" class="text-[15px]">你今天對過了，一天只能對一次。</p>
        <template v-else-if="both">
          <p class="text-[15px]">{{ demo ? '挑一個人對，一天只有一次。' : '選兩個人，票根會並排出現八秒。每個人一天只能對一次。' }}</p>
          <div class="mt-2"><FacePick :people="pairs" :model-value="a" :off="demo ? [] : a ? [a] : []" label="跟誰對票根" @update:model-value="pick" /></div>
        </template>
        <template v-else><p class="text-[15px]">找一個人，兩支手機並排看八秒。一天只有一次。</p><button type="button" class="btn mt-2" data-test="ticket-open" @click="show = [secret.uid, '']">拿出我的半張票根</button></template>
      </div>
      <p v-if="!demo" class="mt-2 text-[15px]"><b>對暗號</b>：要說什麼、怎麼回，寫在「我的身分」裡。</p>
    </template>
    <PinChat v-if="demo" class="mt-3" :day="day" />
    <TicketOver v-if="show" :day="day" :a="show[0]" :b="show[1] || undefined" @close="show = null; a = ''" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { boxOn, isSeen, onePhone, secret } from '../../services/secret'
import { letterNo, type SecretDay } from '../../utils/secret'
import FacePick from './FacePick.vue'
import PinChat from './PinChat.vue'
import TicketOver from './TicketOver.vue'
import { playersOf } from './players'

const props = defineProps<{ day: SecretDay }>()
const demo = computed(() => secret.kind === 'demo'), both = computed(() => demo.value || onePhone.value), open = computed(() => props.day.shown.includes('g'))
const a = ref(''), show = ref<[string, string] | null>(null)
const used = (u: string) => isSeen(props.day.date, `tic-${u}`)
/** 還能對票根的人；手上的東西還沒讀進來就先不出現 */
const pairs = computed(() => {
  if (!both.value || demo.value) return used(secret.uid) || !boxOn(props.day.date).hands[secret.uid]?.pin ? [] : playersOf(props.day).filter(p => p.uid !== secret.uid)
  const l = playersOf(props.day).filter(p => !used(p.uid))
  return l.length > 1 ? l : []
})
const pick = (u: string) => { if (demo.value) show.value = [secret.uid, u]; else if (a.value) show.value = [a.value, u]; else a.value = u }
</script>
