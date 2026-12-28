<template>
  <div class="flex flex-col gap-3">
    <h2 class="mt-1 text-lg font-black">證人說的話</h2>
    <section v-for="w in [0, 1]" :key="w" class="rounded-2xl bg-[#DDEBD9] px-3.5 py-3" :data-test="`case-say-${w}`">
      <h3 class="font-black">{{ witName(day, w) }}的證詞</h3>
      <p v-for="t in say(w)" :key="t" class="mt-1 leading-relaxed">「{{ t }}」</p>
      <p v-if="!say(w).length" class="text-[15px] text-[#6A645A]">第 {{ letterNo(day, String(w + 1)) }} 封信打開後，請{{ witName(day, w) }}念給大家聽。</p>
    </section>
    <template v-if="!onePhone && mine.length"><h2 class="mt-1 text-lg font-black">你保管的證物</h2><CaseItems :day="day" :uid="secret.uid" open /></template>
    <section class="box"><h3 class="font-black">東西在誰那裡</h3><p v-for="x in ITEMS" :key="x" class="mt-1">{{ itemName(day, x) }}：{{ keepers(day, x).map(u => day.names[u]).join('、') }}</p><p class="mt-1 text-[15px] text-[#6A645A]">不在你這裡的，請他說給你聽。</p></section>
    <h2 class="mt-1 text-lg font-black">不可能的點一下劃掉</h2>
    <template v-for="(l, q) in [c.sus, c.loc]" :key="q">
      <h3 class="font-bold">{{ c.ask[q] }}</h3>
      <div class="grid grid-cols-2 gap-1.5"><button v-for="(x, i) in l" :key="x[0]" type="button" class="box !p-2.5 text-left leading-snug" :class="n.nx[`${q}-${i}`] === 1 ? 'line-through opacity-50' : ''" :aria-pressed="n.nx[`${q}-${i}`] === 1" data-test="case-cross" @click="n.nx[`${q}-${i}`] = n.nx[`${q}-${i}`] === 1 ? 0 : 1"><b class="block">{{ x[0] }}</b><small class="text-[14px] text-[#6A645A]">{{ x[3] }}</small></button></div>
    </template>
    <p class="text-[15px] text-[#6A645A]">劃掉的只有這支手機看得到，晚上作答時會寫在選項旁邊。</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { boxOn, onePhone, secret } from '../../services/secret'
import { letterNo, type SecretDay } from '../../utils/secret'
import { holds, keepers, readSay, type Item } from '../../utils/secretCase'
import CaseItems from './CaseItems.vue'
import { caseOf, itemName, witName } from './story'
import { useNotes } from './useNotes'

const props = defineProps<{ day: SecretDay }>()
const ITEMS: Item[] = ['pic', 'photo', 'sheet', 'mine']
const c = caseOf(props.day), n = useNotes(props.day)
const say = (w: number) => readSay(boxOn(props.day.date).env[String(w + 1)])
const mine = computed(() => holds(props.day, secret.uid).filter(x => x !== 'mine'))
</script>
