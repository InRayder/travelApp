<template>
  <div class="flex flex-col gap-3" data-test="bomb-reveal">
    <PhoneNeed v-if="!again" kind="table" note="大家一起看" />
    <p v-if="!loaded" class="py-10 text-center">正在打開答案…</p>
    <div v-else class="stage">
      <div class="sky" v-html="sky"></div>
      <template v-if="!told || again">
        <h2 class="text-center text-2xl font-black">{{ day.boom?.w === 'y' ? `拆掉了，還剩 ${day.boom.l} 秒` : day.boom?.w ? '炸彈爆了' : '這顆炸彈沒有拆' }}</h2>
        <div v-html="day.boom?.w === 'n' ? BOOM : BOMB"></div>
        <section v-if="k" class="rounded-2xl bg-white text-[#2E2C29] px-4 py-3 leading-relaxed" data-test="bomb-key"><h3 class="font-black">正確答案</h3><p>一、{{ k.o.map(i => WIRES[i]).join('、') }}</p><p>二、密碼 {{ k.n }}</p><p>三、{{ WIRES[k.c] }}色，{{ k.m ? `連按 ${k.d[k.c]} 下` : `秒數最後是 ${k.d[k.c]} 時放開` }}</p></section>
      </template>
      <template v-if="told">
        <h2 class="text-center text-2xl font-black mt-3" data-test="bomb-truth">{{ spy ? `${day.names[spy]}是間諜！` : '沒有間諜，大家都很老實' }}</h2>
        <div class="spot end"><div v-for="p in players" :key="p.uid" :class="{ on: !spy || p.uid === spy }"><i v-html="doll(p.look, p.uid === spy)"></i><p class="truncate">{{ p.name }}</p></div></div>
        <section class="rounded-2xl bg-white text-[#2E2C29] px-4 py-3 leading-relaxed"><template v-if="spy && box.hands[spy].lie?.some(Boolean)"><h3 class="font-black">可以拿來騙大家的話</h3><p v-for="(t, i) in STAGES" :key="t">{{ t }}：{{ box.hands[spy].lie?.[i] || '這關沒有說明書' }}</p></template><p v-else>剛剛只是太緊張。</p><p class="mt-1"><b>猜對的人：</b>{{ right.map(u => day.names[u]).join('、') || '沒有人猜對' }}</p></section>
      </template>
      <button v-if="!told && day.players.length > 2" type="button" class="btn mt-4" data-test="bomb-twist" @click="twist">等等，還有一件事…</button>
      <button v-else-if="!again" type="button" class="btn mt-4" :disabled="busy" data-test="secret-finish" @click="run(() => finishDay(day.date))">看結局</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { boxOn, finishDay, refreshDay } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { STAGES, WIRES, readKey } from '../../utils/secretBomb'
import PhoneNeed from './PhoneNeed.vue'
import { BOMB, BOOM, doll } from './art'
import { nightSky } from './films'
import { playersOf } from './players'
import { beep } from './sound'
import { useAct } from './useAct'

const props = defineProps<{ day: SecretDay; again?: boolean }>()
const { busy, run } = useAct()
const sky = nightSky(), box = computed(() => boxOn(props.day.date)), k = computed(() => readKey(box.value.env.v)), players = computed(() => playersOf(props.day))
const loaded = computed(() => props.day.players.every(u => box.value.hands[u]))
const spy = computed(() => props.day.players.find(u => box.value.hands[u]?.spy) || '')
const right = computed(() => props.day.players.filter(u => u !== spy.value && box.value.votes[u] && (box.value.votes[u].who || '') === spy.value))
const told = ref(!!props.again && props.day.players.length > 2)
const twist = () => { told.value = true; beep(784, .4) }
onMounted(() => { if (!loaded.value) void refreshDay(props.day.date) })
</script>
