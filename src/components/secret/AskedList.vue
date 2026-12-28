<template>
  <!-- 兇手劇本的案件板：大家都知道的事、問出來的事、還沒拿出來的東西 -->
  <div class="grid gap-2" data-test="asked-list">
    <h3 class="font-black">問出來的事</h3>
    <p class="-mt-1 text-[15px] text-[#6A645A]">引號裡的話一定是真的。嘴巴說的就不一定。</p>
    <p v-if="!asked.length" class="box text-[15px]">還沒有人拿東西出來問。</p>
    <section v-for="a in asked" :key="a.e" class="box" data-test="asked-one">
      <h4 class="flex items-center gap-3"><i class="block shrink-0 [&_svg]:h-14 [&_svg]:w-[72px]" v-html="cluePic(s.id, a.e)"></i><span class="leading-snug"><b class="text-[#A5312A]">{{ who(a.to) }}</b><small class="block text-[#6A645A]">{{ s.roles[ev[a.e].by].n }}拿「{{ ev[a.e].n }}」來問</small></span></h4>
      <p class="mt-1.5 text-[15px] text-[#6A645A]">{{ ev[a.e].h }}</p>
      <p v-if="!a.hit" class="mt-1.5 font-bold">跟{{ s.roles[a.to].n }}沒有關係。</p>
      <p v-else-if="!a.said.length" class="mt-1.5">有關係。還在想要說哪一句…</p>
      <p v-for="k in a.said" v-else :key="k" class="mt-1.5 font-bold leading-relaxed">「{{ sayText(ev[a.e], k) }}」</p>
    </section>
    <template v-if="left.length">
      <h3 class="mt-1 font-black">{{ tabled(day) ? '沒拿去問的東西' : '還沒拿出來的' }}</h3>
      <p v-if="!tabled(day)" class="rounded-2xl bg-[#F3ECDA] px-4 py-2.5 leading-relaxed" data-test="asked-left">有 {{ holders }} 個人撿到東西，還沒有問。晚上開會時，沒用掉的都會攤開給大家看。</p>
      <section v-for="e in left" v-else :key="e" class="box flex items-center gap-3" data-test="asked-open"><i class="block shrink-0 [&_svg]:h-14 [&_svg]:w-[72px]" v-html="cluePic(s.id, e)"></i><p class="leading-snug"><b>{{ ev[e].n }}</b><small class="block text-[#6A645A]">{{ s.roles[ev[e].by].n }}撿到的</small>{{ ev[e].h }}</p></section>
    </template>
    <h3 class="mt-1 font-black">大家都知道的事</h3>
    <p v-for="(r, i) in s.roles" :key="r.n" class="box flex items-center gap-2 leading-snug"><i class="block shrink-0 [&_svg]:h-14 [&_svg]:w-12" v-html="roleArt(s.id, i)"></i><span><b>{{ who(i) }}</b>：{{ r.see }}</span></p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { SecretDay } from '../../utils/secret'
import { askedAll, crimeOf, sayText, tabled, unasked } from '../../utils/secretCrime'
import { scriptOf } from '../../utils/secretScript'
import { cluePic, roleArt } from './scriptArt'

const props = defineProps<{ day: SecretDay }>()
const s = computed(() => scriptOf(props.day)), ev = computed(() => crimeOf(props.day)?.ev || [])
const who = (r: number) => `${props.day.names[props.day.players[r]] || '旅伴'}，${s.value.roles[r].n}`
/** 剛問的排最上面 */
const asked = computed(() => askedAll(props.day).reverse()), left = computed(() => unasked(props.day))
const holders = computed(() => new Set(left.value.map(e => ev.value[e].by)).size)
</script>
