<template>
  <SheetOver :title="`${onePhone ? day.names[uid] : '我'}的本子`" :sec="60" @close="emit('close')">
    <div class="flex items-center justify-center gap-3"><i class="block [&_svg]:h-16 [&_svg]:w-14" v-html="roleArt(s.id, role)"></i><b class="text-xl" data-test="book-role">你演{{ s.roles[role].n }}</b></div>

    <section v-for="p in won" :key="p.i" class="rounded-2xl bg-[#FBF0CB] text-[#2E2C29] p-3.5 text-left" data-test="book-prize">
      <h3 class="font-black">你贏到的線索</h3>
      <p class="mt-1 leading-relaxed">{{ p.t ? inCity(p.t) : '信封是空的。別人不知道，你可以裝作有。' }}</p>
      <template v-if="!p.pub"><div class="mt-2 grid grid-cols-2 gap-2"><button type="button" class="btn" :disabled="busy" data-test="prize-show" @click="run(() => setPub(day.date, p.i, true))">公開</button><button type="button" class="btn line !text-[#2E2C29]" :disabled="busy" data-test="prize-keep" @click="run(() => setPub(day.date, p.i, false))">自己留著</button></div><p class="mt-1.5 text-sm">留著的話，別人只知道你沒有公開。</p></template>
      <p v-else class="mt-1 text-sm">{{ p.pub === 'y' ? '你公開了。' : '你決定留著。' }}</p>
    </section>

    <div class="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-white/10" role="group" aria-label="章節"><button v-for="i in [0, 1, 2, 3]" :key="i" type="button" class="min-h-11 rounded-xl disabled:opacity-40" :class="ch === i ? 'bg-white text-[#2E2C29] font-bold' : ''" :aria-pressed="ch === i" :disabled="!can.includes(i)" :data-test="`book-ch-${i}`" @click="ch = i">第{{ '一二三四'[i] }}章</button></div>
    <div class="art" v-html="chapterPic(s.id, role, ch)"></div>
    <div class="rounded-2xl bg-[#FFF9E8] text-[#2E2C29] p-2 text-left grid gap-0.5">
      <template v-for="l in lines" :key="l.id">
        <button type="button" class="rounded-xl px-2.5 py-2 min-h-11 text-left leading-relaxed" :class="n.hl.includes(l.id) ? 'bg-[#FBE08A]' : ''" :aria-pressed="n.hl.includes(l.id)" data-test="book-line" @click="mark(l.id)">{{ l.t }}</button>
        <small v-if="day.post?.includes(l.id)" class="px-2.5 pb-1.5 text-[13px] text-[#6A645A]">已經貼到案件板</small>
        <button v-else-if="n.hl.includes(l.id) && left > 0" type="button" class="btn line !text-[#2E2C29] mb-1.5" :disabled="busy" data-test="book-post" @click="run(() => postLine(day.date, uid, l.id))">把這句貼到案件板</button>
      </template>
    </div>
    <p class="leading-relaxed text-[15px]">點一句話畫重點，哪些重要要自己判斷。{{ left > 0 ? `現在還可以貼 ${left} 句。貼出去收不回來，但大家都知道這是真的。` : quota(day) ? '目前可以貼的都貼完了，其他的可以用說的。' : '第一封信打開後，才能貼到案件板。' }}</p>
    <p class="text-[15px] opacity-80">不想說的事，別人問了可以不承認。沒貼出去，晚上多 1 <span class="star">★</span>。</p>
  </SheetOver>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { inCity, onePhone, postLine, setPub } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { chapters, lineId, parseLine, postLeft, prizes, quota, roleAt, scriptOf } from '../../utils/secretScript'
import SheetOver from './SheetOver.vue'
import { chapterPic, roleArt } from './scriptArt'
import { useAct } from './useAct'
import { useNotes } from './useNotes'

const props = defineProps<{ day: SecretDay; uid: string }>()
const emit = defineEmits<{ close: [] }>()
const { busy, run } = useAct()
const s = scriptOf(props.day), role = roleAt(props.day, props.uid), n = useNotes(props.day)
const can = computed(() => chapters(props.day)), left = computed(() => postLeft(props.day, role))
/** 打開時翻到最新的一章；第二天從頭看 */
const ch = ref(props.day.from ? 0 : can.value[can.value.length - 1])
const lines = computed(() => s.roles[role].ch[ch.value].map((l, i) => ({ id: lineId(role, ch.value, i), t: inCity(parseLine(l).t) })))
const won = computed(() => prizes(props.day).filter(p => p.uid === props.uid))
const mark = (id: string) => { n.hl = n.hl.includes(id) ? n.hl.filter(x => x !== id) : [...n.hl, id] }
</script>
