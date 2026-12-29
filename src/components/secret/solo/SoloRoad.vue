<template>
  <!-- 今天的三封信 -->
  <div class="flex flex-col gap-3" data-test="solo-road">
    <h2 class="text-2xl font-black">{{ late ? '還有一晚沒猜' : '今天的信' }}</h2>
    <div class="flex items-center gap-3.5 rounded-[18px] bg-[#F3ECDA] px-3.5 py-3"><SoloWho :on="known" class="w-[84px] h-[96px] shrink-0" /><div><b class="text-lg">他是誰？</b><p class="leading-snug">{{ Object.keys(known).length ? `已經知道：${Object.values(known).map(wearName).join('、')}。` : '' }}{{ ask }}</p></div></div>
    <p v-if="late">{{ +d!.d.slice(5, 7) }}/{{ +d!.d.slice(8) }} 的信還沒猜。先猜完那天的，今天的信才會來。</p>
    <ol class="grid gap-2"><li v-for="k in 3" :key="k" class="grid grid-cols-[44px_1fr_auto] gap-3 items-center"><span class="w-11 h-11 rounded-full grid place-items-center font-black" :class="l[k - 1] ? 'bg-[#CFE3D2]' : 'bg-[#F3ECDA]'">{{ k }}</span><span><b class="block leading-snug">{{ l[k - 1]?.at || (l[k - 1] ? `第 ${k} 封信` : '還沒收到') }}</b><small v-if="l[k - 1]" class="block text-[14px] text-[#6A645A]">{{ soloTask(l[k - 1].k).n }}{{ l[k - 1].star ? '，做到了' : '，跳過了' }}</small></span><b v-if="l[k - 1]?.star" class="star">{{ l[k - 1].star }} 顆星</b></li></ol>
    <template v-if="l.length < 3 && !late">
      <p>到景點時，照常在「今天」頁按「到了」，信就會跳出來。</p>
      <button type="button" class="btn" :class="{ line: dark }" data-test="solo-collect" @click="emit('collect')">{{ l.length ? '到了下一個地方，收信' : '到了第一個地方，收信' }}</button>
    </template>
    <template v-if="dark"><button type="button" class="btn ink" data-test="solo-dark" @click="emit('night')">天黑了，猜猜他是誰</button><p v-if="l.length < 3" class="text-[15px] text-[#6A645A]">還沒收到的信會一起給你，沒做的小挑戰就沒有星星。</p></template>
    <p v-else class="text-[15px] text-[#6A645A]">三封都看完，或下午五點以後，就可以猜。</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { soloPart, soloTask } from '../../../data/soloClues'
import { slotsFor, type SoloDay, type SoloGame } from '../../../utils/solo'
import type { Outfit } from '../../../utils/wardrobe'
import SoloWho from './SoloWho.vue'
import { wearName } from './soloArt'

const props = defineProps<{ g: SoloGame; d?: SoloDay; date: string; dark: boolean }>()
const emit = defineEmits<{ collect: []; night: [] }>()
const l = computed(() => props.d?.l || []), late = computed(() => !!props.d && !!props.date && props.d.d < props.date)
const known = computed<Outfit>(() => Object.fromEntries(props.g.days.filter(x => x.done).flatMap(x => x.q).map(q => [q.s, q.a])))
const ask = computed(() => { const s = props.d?.q.map(q => q.s) || slotsFor(props.g, props.date); return s.length ? `今晚猜：${s.map(x => soloPart(x).n).join('、')}。` : '' })
</script>
