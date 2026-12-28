<template>
  <!-- 請 Claude 做的一頁：照固定的區塊排版。高度和 shared/bookPage.js 算的要一致，改樣式時兩邊一起改 -->
  <div class="made" data-test="made-page">
    <h4 v-if="page.title">{{ page.title }}</h4>
    <p v-if="page.intro" class="intro">{{ page.intro }}</p>
    <div v-for="(b, i) in page.blocks" :key="i" :class="`b ${b.type}`">
      <template v-if="b.type === 'heading' || b.type === 'text'">{{ b.text }}</template>
      <ul v-else-if="b.type === 'check'" :class="{ two: b.columns === 2 }"><li v-for="(t, n) in b.items" :key="n"><u></u><span>{{ t }}</span></li></ul>
      <template v-else-if="b.type === 'say'"><div v-for="(s, n) in b.items" :key="n"><span>{{ s.zh }}</span><b>{{ s.local }}</b><small v-if="s.read">{{ s.read }}</small></div></template>
      <template v-else-if="b.type === 'quiz'">
        <p v-for="(q, n) in b.items" :key="n"><i>{{ n + 1 }}.</i>{{ q.q }}</p>
        <div class="answer">{{ quizAnswers(b) }}</div>
      </template>
      <div v-else-if="b.type === 'grid'" class="cells" :style="{ gridTemplateColumns: `repeat(${b.columns}, minmax(0, 1fr))`, gridAutoRows: `${gridRow(b)}px` }"><div v-for="(t, n) in b.cells" :key="n">{{ t }}</div></div>
      <table v-else-if="b.type === 'table'">
        <thead><tr><th v-for="(t, n) in b.head" :key="n">{{ t }}</th></tr></thead>
        <tbody><tr v-for="(row, n) in b.rows" :key="n"><td v-for="(t, m) in row" :key="m">{{ t }}</td></tr></tbody>
      </table>
      <template v-else-if="b.type === 'lines'"><div v-for="n in b.count" :key="n">{{ b.labels[n - 1] }}</div></template>
      <div v-else-if="b.type === 'draw'" class="frame" :style="{ height: `${b.height}px` }">{{ b.label }}</div>
      <!-- 用 img 放 SVG：裡面的程式不會執行，也連不到外面 -->
      <img v-else-if="b.type === 'svg'" :src="`data:image/svg+xml;charset=utf-8,${encodeURIComponent(b.svg)}`" :alt="b.alt" :style="{ height: `${b.height}px` }">
      <template v-else><div class="bird" v-html="b.pose === 'sit' ? SIT : CHEER"></div><p v-if="b.say">{{ b.say }}</p></template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { AP_CHEER, AP_SITTING } from '../mascot/apei'
import { gridRow, quizAnswers, type BookPageBody } from '../../../shared/bookPage'
import { poseArt } from './bookArt'

defineProps<{ page: BookPageBody }>()
const SIT = poseArt(AP_SITTING), CHEER = poseArt(AP_CHEER)
</script>

<style scoped>
.made { width: 253px; height: 372px; overflow: hidden; overflow-wrap: anywhere; font-size: 12.5px; line-height: 19px; }
h4 { margin: 0 0 6px; height: 24px; font-size: 18px; line-height: 24px; font-weight: 900; white-space: nowrap; }
.intro { font-size: 11.5px; line-height: 16px; color: #5F5A51; margin-bottom: 8px; white-space: pre-line; }
.b + .b { margin-top: 8px; }
.heading { font-size: 14px; line-height: 20px; font-weight: 900; } .text { white-space: pre-line; }
u { text-decoration: none; display: block; width: 12px; height: 12px; border: 1.2px solid #2E2C29; border-radius: 2px; margin-top: 2.5px; }
.check li { display: grid; grid-template-columns: 12px minmax(0, 1fr); gap: 8px; line-height: 17px; padding: 3px 0; } .check .two { display: grid; grid-template-columns: 1fr 1fr; column-gap: 10px; }
.say > div { border-bottom: 1px solid #DAD3C1; padding: 5px 0; } .say span, .say b, .say small { display: block; } .say span { font-size: 11.5px; line-height: 16px; color: #5F5A51; } .say b { font-size: 14.5px; line-height: 20px; } .say small { font-size: 11px; line-height: 15px; color: #5F5A51; }
.quiz p { position: relative; padding: 0 0 8px 18px; line-height: 17px; } .quiz i { position: absolute; left: 0; font-style: normal; font-weight: 700; } .answer { transform: rotate(180deg); font-size: 10.5px; line-height: 14px; color: #5F5A51; padding-bottom: 6px; }
.cells { display: grid; border: 1px solid #2E2C29; } .cells div { border: 0.5px solid #2E2C29; display: grid; place-items: center; text-align: center; padding: 2px 3px; font-size: 11.5px; line-height: 14.5px; overflow: hidden; white-space: pre-line; }
table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 11.5px; line-height: 15px; } th, td { border: 1px solid #8A8478; padding: 3.5px 3px; text-align: left; vertical-align: top; } th { background: #F6EFDF; font-weight: 700; } tr { height: 23px; }
.lines div { height: 26px; border-bottom: 1px solid #A39C8C; padding-top: 6px; font-size: 11.5px; color: #5F5A51; }
.frame { border: 1.5px dashed #8A8478; border-radius: 8px; padding: 4px 10px; font-size: 11.5px; color: #5F5A51; }
img { display: block; width: 100%; object-fit: contain; }
.apei { display: flex; align-items: center; gap: 10px; height: 84px; } .bird :deep(svg) { display: block; height: 84px; width: 88px; } .apei p { font-size: 13px; font-weight: 700; }
</style>
