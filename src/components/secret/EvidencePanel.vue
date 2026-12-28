<template>
  <!-- 兇手劇本，本子最上面：有人來問我、我撿到的東西、贏來的追問 -->
  <template v-if="ev.length && !tabled(day)">
    <section v-for="a in waits" :key="`s${a.e}`" class="rounded-2xl bg-[#FBF0CB] text-[#2E2C29] p-3.5 text-left" data-test="ev-answer">
      <h3 class="text-lg font-black">{{ who(ev[a.e].by) }}拿著東西來問你</h3>
      <div class="mt-1 flex items-center gap-3"><i class="block shrink-0 [&_svg]:h-16 [&_svg]:w-20" v-html="cluePic(s.id, a.e)"></i><p class="leading-snug"><b>{{ ev[a.e].n }}</b><span class="block text-[15px]">{{ ev[a.e].h }}</span></p></div>
      <p class="mt-2 leading-relaxed">這件事跟你有關，躲不掉了。選一句說出來，另一句可以繼續藏著。</p>
      <div class="opt mt-2"><button v-for="k in [0, 1]" :key="k" type="button" :aria-pressed="say[a.e] === k" :data-test="`ev-say-${k}`" @click="say[a.e] = k">「{{ sayText(ev[a.e], k) }}」<small v-if="isSecret(ev[a.e], k) && !hides" class="block text-[13px] text-[#A5312A]">這是你想藏的事</small></button></div>
      <button type="button" class="btn mt-2" :disabled="say[a.e] === undefined || busy" data-test="ev-say" @click="run(() => sayOne(day.date, uid, a.e, say[a.e]!))">就說這一句</button>
      <p class="mt-1.5 text-sm">說了收不回來，大家都看得到。</p>
    </section>

    <section v-for="e in mine" :key="`a${e}`" class="rounded-2xl bg-[#FBF0CB] text-[#2E2C29] p-3.5 text-left" data-test="ev-found">
      <small class="text-[#A5312A] font-bold">你撿到的東西</small>
      <div class="flex items-center gap-3"><i class="block shrink-0 [&_svg]:h-16 [&_svg]:w-20" v-html="cluePic(s.id, e)"></i><p class="leading-snug"><b class="text-lg">{{ ev[e].n }}</b><span class="block text-[15px]">{{ ev[e].h }}</span></p></div>
      <p class="mt-2 leading-relaxed">你覺得跟誰有關？只能問一次，問錯就用掉了。</p>
      <div class="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="問誰"><button v-for="r in others" :key="r" type="button" class="min-w-0 rounded-xl border-2 px-1 py-1.5 text-center leading-tight" :class="ask[e] === r ? 'border-[#E6B422] bg-white font-bold' : 'border-[#E6DDC8] bg-white/60'" :aria-pressed="ask[e] === r" :data-test="`ev-to-${r}`" @click="ask[e] = r"><i class="block [&_svg]:h-14 [&_svg]:w-full" v-html="roleArt(s.id, r)"></i>{{ s.roles[r].n }}<small class="block truncate">{{ day.names[day.players[r]] }}</small></button></div>
      <button type="button" class="btn mt-2" :disabled="ask[e] === undefined || busy" data-test="ev-ask" @click="run(() => askAbout(day.date, uid, e, ask[e]!))">{{ ask[e] === undefined ? '先選一個人' : `拿出來問${s.roles[ask[e]!].n}` }}</button>
      <p class="mt-1.5 text-sm">不急的話先收著，晚點再問。晚上開會時，沒問的都會攤開。</p>
    </section>

    <section v-if="more.length" class="rounded-2xl bg-[#EFE3F5] text-[#2E2C29] p-3.5 text-left" data-test="ev-more">
      <h3 class="font-black">你贏了{{ more.length > 1 ? '兩' : '一' }}次追問</h3>
      <p class="leading-relaxed">{{ press.length ? '選一個回答過的人，另一句也要說出來。' : '有人回答過一句以後才能用。開會以前都有效。' }}</p>
      <div v-if="press.length" class="opt mt-2"><button v-for="a in press" :key="a.e" type="button" :aria-pressed="pick === a.e" data-test="ev-press-pick" @click="pick = a.e"><b>{{ who(a.to) }}</b><span class="block text-[15px]">說過「{{ sayText(ev[a.e], a.said[0]) }}」</span></button></div>
      <button v-if="press.length" type="button" class="btn mt-2" :disabled="!press.some(a => a.e === pick) || busy" data-test="ev-press" @click="run(() => pressMore(day.date, uid, pick, more[0]))">逼問另一句</button>
    </section>
    <p v-for="a in done" :key="`d${a.e}`" class="rounded-2xl bg-white/10 px-4 py-2.5 text-left leading-relaxed" data-test="ev-done"><b>{{ ev[a.e].n }}</b>：{{ !a.hit ? `跟${s.roles[a.to].n}沒有關係。` : a.said.length ? `${s.roles[a.to].n}說：${a.said.map(k => `「${sayText(ev[a.e], k)}」`).join('')}` : `跟${s.roles[a.to].n}有關，等對方選一句回答。` }}</p>
  </template>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { askAbout, pressMore, sayOne } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { askedAll, crimeOf, extras, isSecret, myClues, pressable, sayText, tabled, unasked, waitsFor } from '../../utils/secretCrime'
import { faking, roleAt, scriptOf } from '../../utils/secretScript'
import { cluePic, roleArt } from './scriptArt'
import { useAct } from './useAct'

const props = defineProps<{ day: SecretDay; uid: string }>()
const { busy, run } = useAct()
const s = computed(() => scriptOf(props.day)), ev = computed(() => crimeOf(props.day)?.ev || []), role = computed(() => roleAt(props.day, props.uid))
/** 兇手和共犯沒有守住祕密的星星 */
const hides = computed(() => faking(props.day, props.uid))
const waits = computed(() => waitsFor(props.day, props.uid)), mine = computed(() => myClues(props.day, props.uid).filter(e => unasked(props.day).includes(e)))
const done = computed(() => askedAll(props.day).filter(a => ev.value[a.e].by === role.value))
const more = computed(() => extras(props.day, props.uid)), press = computed(() => pressable(props.day, props.uid))
const others = computed(() => s.value.roles.map((_, r) => r).filter(r => r !== role.value))
const who = (r: number) => `${props.day.names[props.day.players[r]] || '旅伴'}演的${s.value.roles[r].n}`
const say = reactive<Record<number, number | undefined>>({}), ask = reactive<Record<number, number | undefined>>({}), pick = ref(-1)
</script>
