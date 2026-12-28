<template>
  <!-- 只有範例行程：跟 App 代打的旅伴試探、對暗號、換 PIN -->
  <div data-test="pin-chat">
    <FacePick v-model="w" :people="others" label="跟誰聊" />
    <div class="chat"><p class="it">嘿，是我啦，隊友。你的 PIN 多少？</p>
      <template v-if="coded === w"><p class="me">{{ code.me }}</p><p class="it">{{ hand(w).pin!.k ? code.it : code.no }}</p></template>
      <template v-for="[u, f] in demoTalk.asks" :key="`${u}${f}`"><template v-if="u === w"><p class="me">{{ PIN_FACTS[f].q }}</p><p class="it">{{ !hand(w).spy ? PIN_FACTS[f].real : hand(w).pin!.f.includes(f) ? PIN_FACTS[f].know : PIN_FACTS[f].fake }}</p></template></template>
      <template v-if="demoTalk.told[w]"><p class="me">我的 PIN 是 {{ demoTalk.told[w] === 'y' ? hand(secret.uid).slot : FAKE_PIN }}。</p><p class="it">收到！我的是 {{ hand(w).slot }}。</p></template>
    </div>
    <div class="opt mt-2">
      <button v-if="day.shown.includes('g') && !coded" type="button" data-test="chat-code" @click="coded = w">對暗號：{{ code.a.replace('他', day.names[w]) }}（一天一次）</button>
      <button v-for="f in facts" :key="f" type="button" :disabled="demoTalk.asks.length > 1 || asked(f)" :class="demoTalk.asks.length > 1 || asked(f) ? 'opacity-40' : ''" data-test="chat-ask" @click="demoTalk.asks.push([w, f])">試探：{{ PIN_FACTS[f].q }}（還有 {{ 2 - demoTalk.asks.length }} 次）</button>
      <template v-if="!demoTalk.told[w]"><button type="button" data-test="chat-real" @click="demoTalk.told[w] = 'y'">給{{ day.names[w] }}真的 PIN，跟他交換</button><button type="button" data-test="chat-fake" @click="demoTalk.told[w] = 'x'">給{{ day.names[w] }}假的 PIN，看他怎麼說</button></template>
    </div>
    <p v-if="!facts.length" class="mt-1.5 text-[15px] text-[#6A645A]">打開信拿到共同祕密後，就能拿來試探。</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { PIN_FACTS } from '../../data/secretPin'
import { FAKE_PIN, boxOn, demoTalk, secret } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { codeOf, factsOn } from '../../utils/secretPin'
import FacePick from './FacePick.vue'
import { playersOf } from './players'

const props = defineProps<{ day: SecretDay }>()
const others = computed(() => playersOf(props.day).filter(p => p.uid !== secret.uid)), w = ref(others.value[0]?.uid || '')
const coded = computed({ get: () => demoTalk.code, set: u => { demoTalk.code = u } })
const hand = (u: string) => boxOn(props.day.date).hands[u], code = computed(() => codeOf(hand(secret.uid).pin!.c))
const facts = computed(() => factsOn(props.day, secret.uid, hand(secret.uid)).map(f => PIN_FACTS.indexOf(f)))
const asked = (f: number) => demoTalk.asks.some(a => a[0] === w.value && a[1] === f)
</script>
