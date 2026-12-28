<template>
  <div class="flex flex-col gap-3" data-test="pin-reveal">
    <PhoneNeed v-if="!again" kind="table" note="大家一起看" />
    <p v-if="!loaded" class="py-10 text-center">正在打開大家的祕密…</p>
    <div v-else class="stage">
      <div class="sky" v-html="sky"></div>
      <h2 class="text-center text-2xl font-black">{{ told ? `間諜是${spies.map(u => day.names[u]).join('和')}` : ok.length * 2 >= crew.length ? '接頭成功！' : '接頭失敗…' }}</h2>
      <div class="spot" :class="{ end: told }"><div v-for="(p, i) in players" :key="p.uid" :class="{ on: told ? spies.includes(p.uid) : i === spin }"><i v-html="doll(p.look, told && spies.includes(p.uid))"></i><p class="truncate">{{ p.name }}</p></div></div>
      <template v-if="!told"><p class="text-center text-lg">{{ CN(crew.length) }}個隊員，{{ !ok.length ? '沒有人找對隊友' : ok.length === crew.length ? '全部找對了隊友' : `有${CN(ok.length)}個找對了隊友` }}。</p><button type="button" class="btn mt-4" data-test="pin-tell" @click="tell">公布間諜是誰</button></template>
      <template v-else>
        <ul class="grid gap-2 mt-3"><li v-for="p in players" :key="p.uid" class="rounded-2xl bg-white text-[#2E2C29] px-3.5 py-2.5" data-test="pin-row"><b>{{ p.name }}</b><span v-if="spies.includes(p.uid)" class="nw ml-2">間諜</span><span class="float-right tabular-nums">{{ spies.includes(p.uid) ? '假的 ' : '' }}PIN {{ box.hands[p.uid].slot }}</span><p class="leading-snug">{{ line(p.uid) }}</p></li></ul>
        <button v-if="!again" type="button" class="btn mt-4" :disabled="busy" data-test="secret-finish" @click="run(() => finishDay(day.date))">看結局</button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { boxOn, finishDay, refreshDay } from '../../services/secret'
import { CN, type SecretDay } from '../../utils/secret'
import { pinHit, spiesOf } from '../../utils/secretPin'
import PhoneNeed from './PhoneNeed.vue'
import { doll } from './art'
import { nightSky } from './films'
import { playersOf } from './players'
import { beep } from './sound'
import { useAct } from './useAct'

const props = defineProps<{ day: SecretDay; again?: boolean }>()
const { busy, run } = useAct()
const sky = nightSky(), players = computed(() => playersOf(props.day)), box = computed(() => boxOn(props.day.date))
const loaded = computed(() => props.day.players.every(u => box.value.hands[u]))
const spies = computed(() => spiesOf(box.value).filter(u => props.day.players.includes(u))), crew = computed(() => props.day.players.filter(u => !spies.value.includes(u)))
const ok = computed(() => crew.value.filter(u => pinHit(u, box.value)))
const told = ref(!!props.again), spin = ref(0)
const line = (u: string) => {
  const v = box.value.votes[u], to = props.day.names[v?.who || ''], spy = spies.value.includes(u), hit = pinHit(u, box.value)
  if (!v?.who || !v.task) return spy ? '沒有騙到任何人的 PIN。' : '沒有輸入 PIN。'
  if (spy) return hit ? box.value.cards[v.who]?.id === 'shield' ? `騙到${to}的 PIN，可是被護身罩擋掉了。` : `騙到${to}真的 PIN！` : spies.value.includes(v.who) ? `騙到${to}的 PIN，結果他也是間諜。` : `從${to}那裡拿到的是假的。`
  return hit ? `找對了，${to}是隊友。` : spies.value.includes(v.who) ? `相信了${to}，可是他是間諜。` : `${to}是隊友，可是 PIN 不對。`
}
const timer = window.setInterval(() => { if (!told.value) spin.value = (spin.value + 1) % players.value.length }, 160)
const tell = () => { told.value = true; beep(784, .4) }
onMounted(() => { if (!loaded.value) void refreshDay(props.day.date) })
onBeforeUnmount(() => clearInterval(timer))
</script>
