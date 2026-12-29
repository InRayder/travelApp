<template>
  <!-- 圖鑑的「海報」：劇本殺的電影海報、長篇的郵票和海報、昨天的旅人的郵票、偵探任務的票根 -->
  <div class="flex flex-col gap-5" data-test="award-wall">
    <section>
      <h2 class="mb-2 font-bold">隨行劇本殺的海報 <span class="font-normal text-sm pp-muted">{{ got.size }} / {{ SCRIPTS.length }} 部</span></h2>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-4">
        <button v-for="f in films" :key="`${f.tripId}|${f.d}`" type="button" class="text-left" data-test="wall-film" @click="open = { film: f }">
          <AwardArt :film="f" class="ring-1 ring-black/10" />
          <b class="mt-1.5 block text-sm leading-snug">{{ scriptOf({ sc: f.s }).t }}</b><span class="block text-xs pp-muted">{{ day(f.d) }}・{{ ['懸案未解', '真相大白', '滿分通關'][f.ok] }}</span>
        </button>
        <div v-for="s in SCRIPTS.filter(x => !got.has(x.id))" :key="s.id" data-test="wall-blank">
          <div class="aspect-[1050/1485] rounded-lg border-2 border-dashed border-[#D8CFBA] grid place-content-center p-3 text-center font-bold pp-muted">{{ s.t }}</div>
          <span class="mt-1.5 block text-xs pp-muted">{{ s.crime ? `剛好 ${s.roles.length} 個人` : `${s.roles.length} 個角色` }}，還沒玩過</span>
        </div>
      </div>
      <p class="mt-3 text-sm pp-muted">玩完內建的隨行劇本殺就有一張，沒解開也有。每個人三題都答對，會拿到手繪的滿分版；《停在九點十分的鐘》是有人拿到滿分 7 顆星。換城市、換人再玩，又是不同的一張。</p>
    </section>
    <section data-test="wall-longs">
      <h2 class="mb-2 font-bold">長篇的郵票和海報 <span class="font-normal text-sm pp-muted">{{ longs.length }} 本</span></h2>
      <div v-if="longs.length" class="flex flex-col gap-5">
        <div v-for="l in longs" :key="`${l.tripId}|${l.d}|${l.t}`">
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 items-start">
            <button type="button" :aria-label="`${l.t}的郵票`" data-test="wall-long-sheet" @click="open = { long: { fact: l, kind: 'sheet' } }"><LongArt :fact="l" kind="sheet" /></button>
            <button type="button" :aria-label="`${l.t}的海報`" data-test="wall-long-poster" @click="open = { long: { fact: l, kind: posterOf(l) } }"><LongArt :fact="l" :kind="posterOf(l)" class="ring-1 ring-black/10" /></button>
          </div>
          <b class="mt-1.5 block text-sm leading-snug">{{ l.t }}</b><span class="block text-xs pp-muted">{{ day(l.d) }}・{{ l.got.filter(x => x === 2).length }} 章全對{{ posterOf(l) === 'fancy' ? '，精美版海報' : '' }}</span>
        </div>
      </div>
      <p v-else class="rounded-[18px] pp-card px-5 py-6 text-center text-sm pp-muted">玩完一本長篇劇本殺，六張郵票和一張海報會收在這裡。六章都全對，海報是手繪的精美版。</p>
    </section>
    <section data-test="wall-solos">
      <h2 class="mb-2 font-bold">昨天的旅人 <span class="font-normal text-sm pp-muted">{{ solos.length }} 趟</span></h2>
      <div v-if="solos.length" class="flex flex-col gap-5">
        <div v-for="s in solos" :key="`${s.tripId}|${s.d}`">
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 items-start">
            <button type="button" aria-label="昨天的旅人的郵票" data-test="wall-solo-sheet" @click="show(s, 'sheet')"><SoloArt :fact="s" kind="sheet" /></button>
            <button v-if="s.ok" type="button" aria-label="昨天的旅人的海報" data-test="wall-solo-poster" @click="show(s, 'poster')"><SoloArt :fact="s" kind="poster" class="ring-1 ring-black/10" /></button>
          </div>
          <b class="mt-1.5 block text-sm leading-snug">{{ s.c }}</b><span class="block text-xs pp-muted">{{ day(s.d) }}・{{ s.stars }} 顆星{{ s.ok ? '，每晚都猜對' : '' }}</span>
        </div>
      </div>
      <p v-else class="rounded-[18px] pp-card px-5 py-6 text-center text-sm pp-muted">一個人走完「昨天的旅人」，有一套郵票。每晚都猜對，多一張手繪海報。</p>
    </section>
    <section>
      <h2 class="mb-2 font-bold">偵探任務的票根 <span class="font-normal text-sm pp-muted">{{ new Set(tickets.map(t => t.k)).size }} / {{ CASES.length }} 個案子</span></h2>
      <div v-if="tickets.length" class="grid sm:grid-cols-2 gap-3">
        <button v-for="t in tickets" :key="`${t.tripId}|${t.d}`" type="button" :aria-label="`${CASES[t.k]?.n}，${day(t.d)}`" data-test="wall-ticket" @click="open = { ticket: t }"><AwardArt :ticket="t" /></button>
      </div>
      <p v-else class="rounded-[18px] pp-card px-5 py-6 text-center text-sm pp-muted">玩完一個案子，就有一張票根。破案的那張會剪一個星星洞。</p>
    </section>
    <AwardSheet v-if="open" :pic="open.pic" :film="open.film" :ticket="open.ticket" :long="open.long" @close="open = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { CASES } from '../../data/secretCases'
import { SCRIPTS } from '../../data/secretScripts'
import type { FilmCard, LongCard, SoloCard, TicketCard } from '../../utils/collection'
import { scriptOf } from '../../utils/secretScript'
import AwardArt from '../secret/award/AwardArt.vue'
import AwardSheet from '../secret/award/AwardSheet.vue'
import type { SheetPic } from '../secret/award/pic'
import LongArt from '../secret/long/LongArt.vue'
import SoloArt from '../secret/solo/SoloArt.vue'
import type { SoloPic } from '../secret/solo/soloArt'
import type { LongPic } from '../secret/long/art'

const props = defineProps<{ films: FilmCard[]; tickets: TicketCard[]; longs: LongCard[]; solos: SoloCard[] }>()
const open = ref<{ film?: FilmCard; ticket?: TicketCard; long?: { fact: LongCard; kind: LongPic }; pic?: SheetPic } | null>(null), got = computed(() => new Set(props.films.map(f => f.s)))
const show = async (s: SoloCard, kind: SoloPic) => { open.value = { pic: (await import('../secret/solo/soloArt')).soloAward(s, kind) } }
const posterOf = (l: LongCard): LongPic => l.got.length === 6 && l.got.every(x => x === 2) ? 'fancy' : 'plain'
const day = (iso: string) => `${Number(iso.slice(0, 4))}/${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`
</script>
