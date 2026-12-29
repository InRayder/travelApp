<template>
  <!-- 筆記：只存在這支手機，程式不會說對錯 -->
  <div class="flow mt-3" data-test="long-notes" @input="emit('save')" @change="emit('save')">
    <p class="m">寫下來就會存在這支手機，只有你看得到。</p>
    <template v-if="last"><h3>把不可能的劃掉</h3><template v-for="(x, q) in book.finals" :key="q"><template v-if="q !== r"><p>{{ x.q }}</p><div class="opts" :class="x.o ? '' : 'three'"><button v-for="[t, i] in choices(book, q, r)" :key="i" type="button" :class="n.cut[q]?.includes(i) ? 'cut' : ''" :aria-label="`${t}${n.cut[q]?.includes(i) ? '，劃掉了' : ''}`" @click="cut(q, i)">{{ t }}</button></div></template></template></template>
    <h3 class="mt-2">每個人怪不怪</h3>
    <div v-for="x in others" :key="x" class="flow !gap-2"><b>{{ book.roles[x] }}</b><div class="opts three"><button v-for="(t, i) in FEEL" :key="i" type="button" :aria-pressed="person(x).f === i" @click="feel(x, i)">{{ t }}</button></div><input v-model="person(x).t" maxlength="80" placeholder="為什麼？" :aria-label="`${book.roles[x]}的備註`"></div>
    <h3 class="mt-2">時間表</h3><p class="m">寫上幾點、誰在做什麼，會照時間排好。半夜的時間算在前一天。</p>
    <div v-for="t in sorted" :key="n.time.indexOf(t)" class="grid grid-cols-[1fr_1fr_auto] gap-2">
      <select v-model.number="t.d" aria-label="哪一章"><option v-for="(_, j) in book.ch" :key="j" :value="j">第{{ Z[j] }}章</option></select>
      <input v-model.lazy="t.t" type="time" aria-label="幾點"><button type="button" class="tg !px-3" aria-label="刪掉這一行" @click="drop(t)">刪掉</button>
      <input v-model="t.w" class="col-span-3" maxlength="80" placeholder="誰在做什麼" aria-label="誰在做什麼">
    </div>
    <button type="button" class="tg" data-test="long-note-add" @click="n.time.push({ d: chapter, t: '', w: '' }); emit('save')">加一行</button>
    <h3 class="mt-2">隨手記</h3><textarea v-model="n.free" rows="6" maxlength="4000" placeholder="想到什麼就寫什麼" aria-label="隨手記" data-test="long-note-free"></textarea>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { LongPlay } from '../../../../shared/longBook'
import type { LongNotes } from '../../../services/longGame'
import { CHAPTERS as Z, ROLES } from '../../../utils/longGame'
import { choices } from './choices'

/** notes 是 services/longGame 裡會自己更新的那一份，直接改 */
const props = defineProps<{ book: LongPlay; r: number; chapter: number; last: boolean; notes: LongNotes }>()
const emit = defineEmits<{ save: [] }>()
const FEEL = ['相信', '不確定', '怪怪的'], n = computed(() => props.notes), others = computed(() => ROLES.filter(x => x !== props.r))
const person = (x: number) => n.value.who[x] || (n.value.who[x] = {})
const feel = (x: number, i: number) => { const p = person(x); p.f = p.f === i ? undefined : i; emit('save') }
const cut = (q: number, i: number) => { const l = n.value.cut[q] || (n.value.cut[q] = []), at = l.indexOf(i); if (at < 0) l.push(i); else l.splice(at, 1); emit('save') }
const late = (t: string) => { const [h, m] = t.split(':').map(Number); return t ? (h < 5 ? h + 24 : h) * 60 + m : 9999 }
const sorted = computed(() => [...n.value.time].sort((a, b) => a.d - b.d || late(a.t) - late(b.t)))
const drop = (t: LongNotes['time'][number]) => { n.value.time = n.value.time.filter(x => x !== t); emit('save') }
</script>
