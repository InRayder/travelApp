<template>
  <!-- 劇本殺第二天早上：昨晚確認的事、還沒解開的問題、今天會撿到誰的本子 -->
  <div class="flex flex-col gap-3" data-test="secret-sofar">
    <PhoneNeed v-if="onePhone" kind="table" note="大家一起看" />
    <h2 class="text-2xl font-black">前情提要</h2>
    <section v-if="known.length" class="box"><h3 class="font-black">昨晚確認的事</h3><div v-for="x in known" :key="x.q" class="mt-2.5 leading-relaxed"><p class="text-[15px] text-[#6A645A]">{{ x.q }}</p><p class="font-bold">{{ x.a }}</p><p class="text-[15px]">{{ x.why }}</p></div></section>
    <section class="night rounded-[18px] px-4 py-3.5"><h3 class="font-black text-[#F2C94C]">還沒解開的</h3><p v-for="q in open" :key="q" class="mt-2 leading-relaxed">{{ q }}</p></section>
    <section class="rounded-[18px] bg-[#FBF0CB] px-4 py-3"><h3 class="font-black">今天會撿到這些本子</h3>
      <div class="mt-2 flex flex-wrap gap-x-4 gap-y-2"><span v-for="r in left" :key="r.n" class="flex items-center gap-1.5"><i class="block [&_svg]:h-12 [&_svg]:w-10" v-html="r.art"></i>{{ r.n }}</span></div>
      <p class="mt-2 leading-relaxed">每封信換人撿，只有撿到的人看得到，要貼哪幾句自己決定。晚上開會前才全部攤開。</p>
    </section>
    <HowToWin :day="day" />
    <button type="button" class="btn" data-test="sofar-go" @click="emit('done')">開始第二天</button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { inCity, onePhone, secret } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { checks, scriptOf } from '../../utils/secretScript'
import HowToWin from './HowToWin.vue'
import PhoneNeed from './PhoneNeed.vue'
import { roleArt } from './scriptArt'

const props = defineProps<{ day: SecretDay }>()
const emit = defineEmits<{ done: [] }>()
const s = computed(() => scriptOf(props.day)), was = computed(() => secret.days[props.day.from || ''])
const known = computed(() => was.value ? checks(was.value).map(c => ({ q: inCity(c[1]), a: inCity(c[2][c[3]]), why: inCity(c[4]) })) : [])
const open = computed(() => s.value.q.map(q => inCity(q[0])))
const left = computed(() => s.value.roles.map((r, i) => ({ n: r.n, art: roleArt(s.value.id, i) })).slice(props.day.players.length))
</script>
