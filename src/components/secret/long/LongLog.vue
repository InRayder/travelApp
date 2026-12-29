<template>
  <!-- 翻記錄：看過的文件、信、真話、聊天，還有人設和本子 -->
  <div class="flow mt-3" data-test="long-log">
    <button type="button" class="tg self-start" :aria-pressed="only" @click="only = !only">{{ only ? '看全部' : '只看畫重點的' }}</button>
    <p v-if="only && !marks.length">還沒有畫重點。點一下句子，就會畫起來。</p>
    <template v-for="x in parts" :key="x.t"><template v-if="x.l.length"><h3 class="mt-2">{{ x.t }}</h3><DocSheet v-for="d in x.l" :key="d.title" v-bind="d" :marks="marks" :only="only" @mark="emit('mark', $event)" /></template></template>
    <template v-if="!only">
      <details v-if="seen('meet').length"><summary>四個角色的人設，大家都能看</summary><CastCards :book="book" :names="g.cast.map(u => u ? g.names[u] : '程式演')" /></details>
      <template v-for="r in here" :key="r">
        <details v-if="roles.includes(r)"><summary>{{ here.length > 1 ? `${book.roles[r]}的祕密人設，別人不要打開` : '你的祕密人設' }}</summary><MyRole :book="book" :r="r" /></details>
        <details v-if="chaptersOf(r).length" data-test="long-log-book"><summary>{{ here.length > 1 ? `${book.roles[r]}的本子，別人不要打開` : '你的本子' }}</summary><div class="flow"><template v-for="c in chaptersOf(r)" :key="c"><h3>第{{ Z[c] }}章：{{ book.ch[c].t }}</h3><BookText :book="book" :r="r" :c="c" /></template></div></details>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { LongPlay } from '../../../../shared/longBook'
import { CHAPTERS as Z, ROLES, talkOf, thenOf, type LongAt, type LongGame } from '../../../utils/longGame'
import BookText from './BookText.vue'
import CastCards from './CastCards.vue'
import DocSheet from './DocSheet.vue'
import MyRole from './MyRole.vue'

const props = defineProps<{ book: LongPlay; g: LongGame; here: number[]; done: LongAt[]; marks: string[] }>()
const emit = defineEmits<{ mark: [id: string] }>()
const only = ref(false)
/** 看過的這一種步驟 */
function seen<K extends LongAt['k']>(k: K) { return props.done.filter(s => s.k === k) as (LongAt & { k: K })[] }
const roles = computed(() => seen('role').map(s => s.r)), chaptersOf = (r: number) => seen('book').filter(s => s.r === r).map(s => s.c)
const parts = computed(() => {
  const b = props.book, docs = seen('docs').map(s => s.c), one = (title: string, items: { id: string; t: string }[], then?: string) => ({ title, items, then })
  const has = <T extends { items: { id: string }[] }>(l: T[]) => l.filter(d => d.items.some(x => !only.value || props.marks.includes(x.id)))
  const said = seen('item').filter(s => props.g.said[s.n] !== undefined).map(s => ({ id: `i${s.n}`, t: `${b.roles[b.items[s.n].on]}：「${b.items[s.n].say[props.g.said[s.n]]}」（${b.items[s.n].n}）` }))
  const talk = seen('talk').flatMap(s => s.cs).flatMap(c => ROLES.filter(r => !props.g.cast[r]).map(r => ({ id: `t${r}${c}`, t: `${b.roles[r]}：「${talkOf(b.talk[r][c]).say}」` })))
  return [
    { t: '文件', l: has(b.docs.flatMap((d, i) => docs.includes(d.ch) ? [one(`第${Z[d.ch]}章，${d.n}`, d.l.map((t, k) => ({ id: `d${i}.${k}`, t })), thenOf(b, d.ch))] : [])) },
    { t: '信', l: has([one(b.from, seen('letter').map(s => ({ id: `l${s.c}`, t: b.letters[s.c] })))]) },
    { t: '真話', l: has([one('被問到時說的，一定是真的', said)]) },
    { t: '聊天', l: has([one('不一定是真的', talk)]) },
  ]
})
</script>
