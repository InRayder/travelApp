<template>
  <!-- 接頭的晚上：每個人只能輸入一次 PIN -->
  <div class="flex flex-col gap-3" data-test="pin-night">
    <PhoneNeed v-if="uid" :kind="onePhone ? 'pass' : 'own'" note="輸入時別讓旁邊的人看到" />
    <template v-if="uid && !ready">
      <h2 class="text-xl font-black">把手機交給{{ day.names[uid] }}</h2><div class="hold py-6"><i v-html="doll(day.players.indexOf(uid))"></i></div>
      <button type="button" class="btn" data-test="pin-me" @click="ready = true">拿到了，開始輸入</button>
    </template>
    <template v-else-if="uid">
      <h2 class="text-xl font-black">你拿到誰的 PIN？</h2>
      <p class="leading-relaxed">最後的機會：還沒對暗號、對票根、換 PIN 的，現在先去。間諜也一樣輸入，才不會露餡。</p>
      <PinDay v-if="secret.kind === 'demo'" :day="day" />
      <FacePick v-model="who" :people="players" :off="[uid]" :self="uid" label="這是誰的 PIN" />
      <template v-if="who">
        <h3 class="font-black">{{ day.names[who] }}的 PIN</h3>
        <p class="digits" aria-live="polite" :aria-label="`輸入了 ${pad || '還沒有'}`"><b v-for="i in 4" :key="i">{{ pad[i - 1] ?? '' }}</b></p>
        <div class="keys"><button v-for="k in ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'x']" :key="k" type="button" :disabled="!k" :class="k ? '' : 'invisible'" :aria-label="k === 'x' ? '刪掉一個' : k" :data-test="`key-${k}`" @click="press(k)">{{ k === 'x' ? '刪掉' : k }}</button></div>
      </template>
      <button type="button" class="btn" :disabled="!who || pad.length < 4 || busy" data-test="pin-lock" @click="send(false)">確定，不能改了</button>
      <button type="button" class="btn line" :disabled="busy" data-test="pin-none" @click="send(true)">我沒有拿到 PIN</button>
    </template>
    <template v-else>
      <h2 class="text-xl font-black">{{ left.length ? '鎖住了' : '大家都輸入好了' }}</h2>
      <p v-if="left.length">對不對，等一下一起公布。還在等：{{ left.map(u => day.names[u]).join('、') }}</p><p v-else>把手機放在大家都看得到的地方。</p>
      <div class="hold py-4"><i v-html="doll(0)"></i></div>
      <button type="button" class="btn" :class="left.length ? 'line' : ''" :disabled="busy" data-test="secret-reveal" @click="run(() => revealDay(day.date))">{{ left.length ? '不等了，直接公布' : '公布' }}</button>
      <p v-if="left.length" class="text-[15px] text-[#6A645A]">有人先睡了也沒關係。明天早上六點後打開 App，會自動公布。</p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { castVote, onePhone, revealDay, secret } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import FacePick from './FacePick.vue'
import PhoneNeed from './PhoneNeed.vue'
import PinDay from './PinDay.vue'
import { doll } from './art'
import { playersOf } from './players'
import { useAct } from './useAct'

const props = defineProps<{ day: SecretDay }>()
const { busy, run } = useAct()
const players = computed(() => playersOf(props.day)), left = computed(() => props.day.players.filter(u => !props.day.voted.includes(u)))
const uid = computed(() => onePhone.value ? left.value[0] || '' : left.value.includes(secret.uid) ? secret.uid : '')
const ready = ref(!onePhone.value), who = ref(''), pad = ref('')
watch(uid, () => { ready.value = !onePhone.value; who.value = ''; pad.value = '' })
watch(who, () => { pad.value = '' })
const press = (k: string) => { pad.value = k === 'x' ? pad.value.slice(0, -1) : (pad.value + k).slice(0, 4) }
const send = (none: boolean) => run(() => castVote(props.day.date, uid.value, none ? { who: '' } : { who: who.value, task: pad.value }))
</script>
