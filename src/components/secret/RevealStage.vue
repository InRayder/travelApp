<template>
  <div class="flex flex-col gap-3" data-test="secret-reveal-stage">
    <PhoneNeed kind="table" note="大家一起看" />
    <p v-if="!loaded" class="py-10 text-center">正在打開大家的祕密…</p>
    <div v-else class="stage">
      <div class="sky" v-html="sky"></div>
      <template v-if="day.mode === 'spy'">
        <h2 class="text-center text-2xl font-black">{{ stopped ? `是${day.names[spy]}！` : '今天的臥底是…' }}</h2>
        <div class="spot" :class="{ end: stopped }"><div v-for="(p, i) in players" :key="p.uid" :class="{ on: stopped ? p.uid === spy : i === spin }"><i v-html="doll(p.look, stopped && p.uid === spy)"></i><p class="truncate">{{ p.name }}</p></div></div>
        <button v-if="!stopped" type="button" class="btn" data-test="secret-stop" @click="stop">停！</button>
        <p v-else class="text-center text-lg">{{ right.length > 1 ? `${right.map(u => day.names[u]).join('、')}都猜中，臥底被抓到了。` : right.length ? `只有${day.names[right[0]]}猜中，臥底逃過一劫。` : '沒有人猜中，演得太好了。' }}</p>
      </template>
      <h2 v-else class="text-center text-2xl font-black">原來大家都在演</h2>
      <template v-if="stopped">
        <section v-for="r in rows" :key="r.p.uid" class="mt-3 rounded-2xl bg-white text-[#2E2C29] p-3.5" data-test="secret-truth">
          <div class="flex gap-3 items-center"><i v-if="day.mode === 'all'" class="block w-14 shrink-0 [&_svg]:h-[72px] [&_svg]:w-full" v-html="doll(r.p.look, true)"></i>
            <div class="min-w-0"><h3 class="font-black">{{ r.p.name }}的任務</h3><p class="text-lg leading-snug">{{ r.t }}</p><p v-if="day.mode === 'all'" class="text-sm text-[#6A645A]">{{ r.by.length ? `被${r.by.map(u => day.names[u]).join('、')}猜中` : '沒有人猜中' }}</p></div></div>
          <p v-if="!r.done" class="mt-2 text-[15px]">{{ r.voted ? `${r.p.name}說這次沒做到。` : `${r.p.name}沒有回報，這次不算。` }}</p>
          <p v-else-if="!onePhone && r.p.uid === secret.uid" class="mt-2 text-[15px]">你說有做到，等大家認同。{{ tally(r.p.uid) }}</p>
          <template v-else><p class="mt-2 text-[15px]">{{ r.p.name }}說有做到，{{ onePhone ? '大家' : '你' }}認同嗎？{{ onePhone ? '' : tally(r.p.uid) }}</p>
            <div class="mt-1.5 grid grid-cols-2 gap-2"><button v-for="ok in [true, false]" :key="String(ok)" type="button" class="min-h-11 rounded-xl border-2 font-bold" :class="mine(r.p.uid) === ok ? 'border-[#E6B422] bg-[#FBF0CB]' : 'border-[#E6DDC8]'" :aria-pressed="mine(r.p.uid) === ok" :disabled="busy" @click="run(() => judgeTask(day.date, r.p.uid, judge, ok))">{{ ok ? '認同' : '不算' }}</button></div></template>
        </section>
        <button type="button" class="btn mt-4" :disabled="busy" data-test="secret-finish" @click="run(() => finishDay(day.date))">{{ onePhone ? '看結局' : '大家都按好了，看結局' }}</button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { boxOn, finishDay, judgeTask, onePhone, refreshDay, secret } from '../../services/secret'
import { guessedBy, spyOf, taskOf, type SecretDay } from '../../utils/secret'
import PhoneNeed from './PhoneNeed.vue'
import { doll } from './art'
import { nightSky } from './films'
import { playersOf } from './players'
import { beep } from './sound'
import { useAct } from './useAct'

const props = defineProps<{ day: SecretDay }>()
const { busy, run } = useAct()
const sky = nightSky(), players = computed(() => playersOf(props.day)), box = computed(() => boxOn(props.day.date))
const loaded = computed(() => Object.keys(box.value.hands).length === props.day.players.length)
const spy = computed(() => spyOf(box.value))
const stopped = ref(props.day.mode === 'all' || Object.keys(props.day.judge).length > 0), spin = ref(0)
const right = computed(() => props.day.players.filter(u => u !== spy.value && box.value.votes[u]?.who === spy.value))
const rows = computed(() => players.value.filter(p => props.day.mode === 'all' || p.uid === spy.value).map(p => ({ p, t: taskOf(box.value.hands[p.uid])?.t || '', by: props.day.mode === 'all' ? guessedBy(props.day, p.uid, box.value) : [], done: !!box.value.votes[p.uid]?.done, voted: !!box.value.votes[p.uid] })))
const judge = computed(() => onePhone.value ? 'all' : secret.uid)
const mine = (u: string) => props.day.judge[u]?.[judge.value] ?? (onePhone.value ? true : undefined)
const tally = (u: string) => { const l = Object.values(props.day.judge[u] || {}); return l.length ? `（認同 ${l.filter(Boolean).length}，不算 ${l.filter(x => !x).length}）` : '' }
const timer = window.setInterval(() => { if (!stopped.value) spin.value = (spin.value + 1) % players.value.length }, 160)
const stop = () => { stopped.value = true; beep(784, .4) }
onMounted(() => { if (!loaded.value) void refreshDay(props.day.date) })
onBeforeUnmount(() => clearInterval(timer))
</script>
