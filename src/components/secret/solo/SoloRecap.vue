<template>
  <!-- 旅程回顧裡的一段：昨天的旅人的明信片、補拍的底片和紀念品。只存在這支手機，所以只有自己看得到 -->
  <section v-if="g && secretOn && !askedToJoin && days.length" class="sg rounded-[18px] rc-card px-4 py-4" data-test="recap-solo">
    <h2 class="text-lg font-black">昨天的旅人</h2><p class="text-[13px] rc-muted">一個人的祕密行動。只有這支手機看得到，分享出去的回顧不會有這一段</p>
    <p class="mt-2 text-[15px] rc-body">{{ facts }}</p>
    <h3 class="mt-3 font-bold">每天的明信片</h3>
    <!-- eslint-disable vue/no-v-html -- App 自己畫的圖，使用者的字有跳脫 -->
    <div class="row"><button v-for="(c, i) in cards" :key="i" type="button" class="solo-pic w-[78%] sm:w-[46%]" :aria-label="`放大第 ${i + 1} 張明信片`" data-test="recap-solo-card" @click="big = { svg: () => c, title: '明信片', file: `明信片-${days[i].d}`, wide: true }" v-html="c"></button></div>
    <template v-if="shots.length"><h3 class="mt-3 font-bold">他沒拍完的底片</h3>
      <div class="row"><button v-if="film.length > 1" type="button" class="solo-pic h-[230px] [&_svg]:!h-full [&_svg]:!w-auto" aria-label="放大整捲底片" data-test="recap-solo-film" @click="big = { svg: () => filmRoll(film, g!.city), title: '整捲底片', file: '他沒拍完的底片', wide: film.length > 1 && film.length < 4 }" v-html="filmRoll(film, g.city)"></button><button v-for="s in shots" :key="s.file" type="button" class="solo-pic h-[230px] [&_svg]:!h-full [&_svg]:!w-auto" :aria-label="`放大${s.title}`" data-test="recap-solo-shot" @click="big = { svg: () => s.svg, title: s.title, file: s.file, wide: s.wide }" v-html="s.svg"></button></div></template>
    <template v-if="g.end && fact"><h3 class="mt-3 font-bold">走完拿到的</h3>
      <div class="row"><button v-for="k in (fact.ok ? ['sheet', 'poster'] as const : ['sheet'] as const)" :key="k" type="button" class="solo-pic w-[44%] sm:w-[28%]" :aria-label="k === 'sheet' ? '放大郵票' : '放大海報'" :data-test="`recap-solo-${k}`" @click="big = soloAward(fact!, k)" v-html="soloPic(fact, k)"></button></div></template>
    <!-- eslint-enable vue/no-v-html -->
    <RouterLink to="/secret" class="mt-1 min-h-11 inline-flex items-center gap-1 text-sm font-bold rc-accent">翻每天的信<font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[10px]" /></RouterLink>
    <AwardSheet v-if="big" :pic="big" @close="big = null" />
  </section>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import '@fontsource/lxgw-wenkai-tc/700.css'
import { SOLO_FRAMES } from '../../../data/soloClues'
import { askedToJoin, secretOn } from '../../../services/secret'
import { getShot, soloGame } from '../../../services/solo'
import { MORE, soloFactOf, soloStars } from '../../../utils/solo'
import AwardSheet from '../award/AwardSheet.vue'
import type { SheetPic } from '../award/pic'
import { filmRoll, framedPhoto, postcard, soloAward, soloPic } from './soloArt'
import '../secret.css'
import './solo.css'

const g = soloGame, big = shallowRef<SheetPic | null>(null), days = computed(() => g.value?.days.filter(d => d.done) || [])
/** 每天三張照片，沒有的是空字串 */
const pics = shallowRef<string[][]>([]), more = shallowRef<string[][]>([])
watch(days, async l => { const p = await Promise.all(l.map(d => Promise.all(d.l.map((x, i) => x.r?.pic ? getShot(d.d, i) : '')))); const m = await Promise.all(l.map(d => Promise.all((d.more || []).map((_, i) => getShot(d.d, MORE + i))))); if (l === days.value) { pics.value = p; more.value = m } }, { immediate: true })
const cards = computed(() => days.value.map((d, i) => postcard(g.value!, d, pics.value[i] || [])))
const film = computed(() => days.value.flatMap((d, i) => [...d.l.map((l, k) => ({ l, url: pics.value[i]?.[k], d: d.d })), ...(d.more || []).map((l, k) => ({ l, url: more.value[i]?.[k], d: d.d }))].filter(s => s.l.k === 'shoot' && s.url)))
const shots = computed(() => film.value.map((s, i) => ({ svg: framedPhoto(s, g.value!.city), title: SOLO_FRAMES[s.l.n]?.t || '補拍的照片', file: `底片-${s.d}-${i + 1}`, wide: !!s.l.r?.wide })))
const fact = computed(() => g.value ? soloFactOf(g.value) : null)
const facts = computed(() => { const l = days.value.flatMap(d => d.l), q = days.value.flatMap(d => d.q); return `${days.value.length} 天，做了 ${l.filter(x => x.star).length} 個小挑戰，${q.length} 樣東西猜對 ${q.filter(x => x.won).length} 樣，拿到 ${soloStars(g.value!)} 顆星。` })
</script>

<style scoped>
.row { display: flex; gap: 10px; overflow-x: auto; margin: 6px -16px 0; padding: 0 16px 8px; scroll-snap-type: x proximity; scroll-padding: 16px; }
.row > button { flex: none; scroll-snap-align: start; border-radius: 6px; box-shadow: 0 0 0 1px #0001, 0 3px 0 #0001; }
</style>
