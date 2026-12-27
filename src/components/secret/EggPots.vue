<template>
  <div v-if="g && g.win.length" class="pots" data-test="egg-pots">
    <h3 class="font-black">{{ !turn ? '蛋都敲開了' : taps ? `再敲 ${3 - taps} 下` : `${day.names[turn]}，挑一顆蛋敲三下` }}</h3>
    <div class="grid grid-cols-3 gap-2 mt-2">
      <button v-for="(n, k) in g.pot" :key="k" type="button" :class="[open(k) ? 'open' : egg === k ? `k${taps}` : '', who(k) ? 'mine' : '']" :disabled="open(k) || busy || (taps > 0 && egg !== k)" :aria-label="`第 ${k + 1} 顆蛋`" :data-test="`egg-${k}`" @click="knock(k)">
        <i v-html="art[k]"></i><b v-if="open(k)">{{ n }} <span class="star">★</span></b><small>{{ who(k) ? day.names[who(k)!] : open(k) ? '沒人選' : '？' }}</small>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { knockEgg } from '../../services/secret'
import { useNotificationStore } from '../../stores/notification'
import type { SecretDay } from '../../utils/secret'
import { egg as eggArt } from './art'
import { beep } from './sound'

const props = defineProps<{ day: SecretDay; at: number }>()
const g = computed(() => props.day.games[props.at])
const art = Array.from({ length: 6 }, eggArt)
const turn = computed(() => g.value.win.find(u => g.value.got[u] === undefined))
const who = (k: number) => Object.keys(g.value.got).find(u => g.value.got[u] === k)
const open = (k: number) => who(k) !== undefined || !turn.value
const egg = ref(-1), taps = ref(0), busy = ref(false)
const knock = async (k: number) => {
  egg.value = k
  taps.value++
  beep(300 + taps.value * 90, .07)
  if (taps.value < 3) return
  busy.value = true
  try { await knockEgg(props.day.date, props.at, turn.value!, k); beep(880, .3) } catch (e) { useNotificationStore().add((e as Error).message, 'error') }
  taps.value = 0
  egg.value = -1
  busy.value = false
}
</script>
