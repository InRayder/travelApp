<template>
  <!-- 公用文件：大家都看得到 -->
  <div class="grid gap-1.5" data-test="doc-list">
    <details v-for="x in list" :key="x.n" class="fold"><summary>{{ x.n }}</summary>
      <div v-if="x.art" class="art" v-html="x.art"></div>
      <div class="mt-2 grid gap-1.5 leading-relaxed"><template v-for="(t, i) in x.h" :key="i"><h4 v-if="t.startsWith('#')" class="mt-1 text-[14px] font-bold text-[#A5312A]">{{ t.slice(1) }}</h4><p v-else>{{ t }}</p></template></div>
    </details>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { inCity, secret } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { asMine, checks, docsOf, leftChapters, parseLine, scriptOf } from '../../utils/secretScript'
import { docPic } from './scriptArt'

const props = defineProps<{ day: SecretDay }>()
const list = computed(() => {
  const d = props.day, s = scriptOf(d), was = d.from ? secret.days[d.from] : undefined, left = leftChapters(d)
  return [
    // 第一天的檢查點，隔天就是確認過的事
    ...(was ? [{ n: '昨晚確認的事', art: '', h: checks(was).flatMap(c => [`#${inCity(c[1])}`, inCity(`${c[2][c[3]]}。${c[4]}`)]) }] : []),
    ...docsOf(d).map(x => ({ n: inCity(x.n), art: inCity(docPic(s.id, x.n)), h: x.h.map(inCity) })),
    ...(left.length ? s.roles.slice(d.players.length).map(r => ({ n: `${r.n}留下的本子`, art: '', h: left.flatMap(c => [`#第${'一二三四'[c]}章，${s.when[c]}`, ...r.ch[c].map(l => inCity(asMine(parseLine(l).t)))]) })) : []),
  ]
})
</script>
