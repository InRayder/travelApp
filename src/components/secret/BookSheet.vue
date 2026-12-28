<template>
  <SheetOver :title="`${onePhone ? day.names[uid] : '我'}的本子`" :sec="60" @close="emit('close')">
    <div class="flex items-center justify-center gap-3"><i class="block [&_svg]:h-16 [&_svg]:w-14" v-html="roleArt(s.id, bk)"></i><b class="text-xl" data-test="book-role">{{ bk === role ? `你演${s.roles[role].n}` : `你撿到${s.roles[bk].n}的本子` }}</b></div>
    <div v-if="books.length > 1" class="flex flex-wrap justify-center gap-1.5" role="group" aria-label="哪一本"><button v-for="r in books" :key="r" type="button" class="min-h-11 rounded-xl px-3.5" :class="bk === r ? 'bg-white text-[#2E2C29] font-bold' : 'bg-white/10'" :aria-pressed="bk === r" :data-test="`book-of-${r}`" @click="turn(r)">{{ r === role ? '自己的' : s.roles[r].n }}</button></div>

    <EvidencePanel :day="day" :uid="uid" />
    <section v-for="p in won" :key="p.i" class="rounded-2xl bg-[#FBF0CB] text-[#2E2C29] p-3.5 text-left" data-test="book-prize">
      <h3 class="font-black">你贏到的線索</h3>
      <p class="mt-1 leading-relaxed">{{ p.t ? inCity(p.t) : '信封是空的。別人不知道，你可以裝作有。' }}</p>
      <template v-if="!p.pub"><div class="mt-2 grid grid-cols-2 gap-2"><button type="button" class="btn" :disabled="busy" data-test="prize-show" @click="run(() => setPub(day.date, p.i, true))">公開</button><button type="button" class="btn line !text-[#2E2C29]" :disabled="busy" data-test="prize-keep" @click="run(() => setPub(day.date, p.i, false))">自己留著</button></div><p class="mt-1.5 text-sm">留著的話，別人只知道你沒有公開。</p></template>
      <p v-else class="mt-1 text-sm">{{ p.pub === 'y' ? '你公開了。' : '你決定留著。' }}</p>
    </section>

    <div class="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-white/10" role="group" aria-label="章節"><button v-for="i in [0, 1, 2, 3]" :key="i" type="button" class="min-h-11 rounded-xl disabled:opacity-40" :class="ch === i ? 'bg-white text-[#2E2C29] font-bold' : ''" :aria-pressed="ch === i" :disabled="!can.includes(i)" :data-test="`book-ch-${i}`" @click="ch = i; pick = ''">第{{ '一二三四'[i] }}章</button></div>
    <p class="text-[#F2C94C] font-bold" data-test="book-when"><font-awesome-icon icon="fa-regular fa-clock" class="mr-1.5" aria-hidden="true" />{{ s.when[ch] }}</p>
    <div class="art" v-html="chapterPic(s.id, bk, ch)"></div>
    <div class="rounded-2xl bg-[#FFF9E8] text-[#2E2C29] p-2 text-left grid gap-0.5">
      <template v-for="l in lines" :key="l.id">
        <button type="button" class="rounded-xl px-2.5 py-2 min-h-11 text-left leading-relaxed" :class="pick === l.id ? 'bg-[#FBE08A]' : ''" :aria-pressed="pick === l.id" data-test="book-line" @click="pick = pick === l.id ? '' : l.id">{{ l.t }}</button>
        <small v-if="day.post?.includes(l.id)" class="px-2.5 pb-1.5 text-[13px] text-[#6A645A]">已經貼到案件板</small>
        <div v-if="pick === l.id && (canPost(l.id) || !onePhone)" class="grid gap-1.5 mb-1.5" :class="canPost(l.id) && !onePhone ? 'grid-cols-2' : ''">
          <button v-if="canPost(l.id)" type="button" class="btn line !text-[#2E2C29]" :disabled="busy" data-test="book-post" @click="run(() => postLine(day.date, uid, l.id))">貼到案件板</button>
          <button v-if="!onePhone" type="button" class="btn line !text-[#2E2C29]" :disabled="n.seq.includes(l.mine) || n.seq.length >= 20" data-test="book-note" @click="n.seq.push(l.mine)">{{ n.seq.includes(l.mine) ? '筆記裡有了' : n.seq.length >= 20 ? '筆記滿了' : '放進筆記' }}</button>
        </div>
      </template>
    </div>
    <p v-if="s.crime" class="leading-relaxed text-[15px]">本子只有你看得到。要告訴別人什麼、要不要說真的，都由你決定。{{ onePhone ? '' : '點一句話，可以放進筆記。' }}</p>
    <p v-else class="leading-relaxed text-[15px]">點一句話選起來，一次選一句，哪些重要要自己判斷。{{ bk !== role ? `這一章只有你看得到，${got > 0 ? `還可以貼 ${got} 句，要貼哪句由你決定。` : '兩句都貼完了。'}晚上開會前會全部攤開。` : left > 0 ? `現在還可以貼 ${left} 句。貼出去收不回來，但大家都知道這是真的。` : quota(day) ? '目前可以貼的都貼完了，其他的可以用說的。' : '第一封信打開後，才能貼到案件板。' }}</p>
    <section v-if="s.crime" class="rounded-2xl bg-white/10 px-4 py-3 text-left leading-relaxed" data-test="book-goal"><h3 class="font-black text-[#F2C94C]">{{ known ? '你的目標' : '你還不知道自己是誰' }}</h3><p>{{ goalOf(day, uid).win }}</p><p v-if="known && !faking(day, uid)" class="mt-1">你想藏的事：{{ s.roles[role].sec }}。沒被問出來，晚上多 1 <span class="star">★</span>。</p></section>
    <HowToWin :day="day" :uid="uid" />
    <p v-if="bk === role && !s.crime" class="text-[15px] opacity-80">不想說的事，別人問了可以不承認。沒貼出去，晚上多 1 <span class="star">★</span>。</p>
  </SheetOver>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { inCity, onePhone, postLine, setPub } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { asMine, chapters, faking, foundBy, foundLeft, lineId, mayPost, parseLine, postLeft, prizes, quota, roleAt, scriptOf } from '../../utils/secretScript'
import EvidencePanel from './EvidencePanel.vue'
import HowToWin from './HowToWin.vue'
import SheetOver from './SheetOver.vue'
import { chapterPic, roleArt } from './scriptArt'
import { goalOf } from './story'
import { useAct } from './useAct'
import { useNotes } from './useNotes'

const props = defineProps<{ day: SecretDay; uid: string }>()
const emit = defineEmits<{ close: [] }>()
const { busy, run } = useAct()
const s = scriptOf(props.day), role = roleAt(props.day, props.uid), n = useNotes(props.day)
/** 第二天會撿到別人的本子：自己的、撿到的，一次看一本 */
const found = computed(() => foundBy(props.day, props.uid)), last = found.value[found.value.length - 1]
const books = computed(() => [role, ...new Set(found.value.map(f => f.r))]), bk = ref(last ? last.r : role)
const pages = (r: number) => r === role ? chapters(props.day) : found.value.filter(f => f.r === r).map(f => f.c)
const can = computed(() => pages(bk.value)), got = computed(() => foundLeft(props.day, bk.value, ch.value)), left = computed(() => postLeft(props.day, role))
/** 打開時翻到最新的一章；第二天先看剛撿到的，沒撿到就從頭看 */
const ch = ref(last ? last.c : props.day.from ? 0 : can.value[can.value.length - 1])
const lines = computed(() => s.roles[bk.value].ch[ch.value].map((l, i) => ({ id: lineId(bk.value, ch.value, i), t: inCity(bk.value === role ? parseLine(l).t : asMine(parseLine(l).t)), mine: inCity(asMine(parseLine(l).t)) })))
/** 兇手劇本讀到第三章，才知道自己是不是兇手 */
const known = computed(() => chapters(props.day).includes(2))
const won = computed(() => prizes(props.day).filter(p => p.uid === props.uid))
/** 選起來的那一句，一次只有一句 */
const pick = ref('')
const canPost = (id: string) => mayPost(props.day, props.uid, id)
const turn = (r: number) => { bk.value = r; pick.value = ''; const l = pages(r); ch.value = r === role ? 0 : l[l.length - 1] }
</script>
