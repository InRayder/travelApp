<template>
  <!-- 「線條多寡」「線條粗細」的動畫說明：滑桿左右移，圖跟著變 -->
  <div class="hint flex items-center gap-4 rounded-2xl bg-[#F1EDE2] p-3" :class="`is-${kind}`" :data-test="`stamp-hint-${kind}`">
    <div class="shrink-0 w-32">
      <svg viewBox="0 0 160 124" class="block w-full rounded-xl bg-white text-[#B5302A]" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <!-- 主要輪廓 -->
        <g class="base">
          <path d="M34 114l10-28h72l10 28zM50 86V68h60v18M38 68q12-3 18-14h48q6 11 18 14zM62 54V40h36v14M50 40q14-4 20-20h20q6 16 20 20z" />
        </g>
        <!-- 往右才出現的細節 -->
        <g v-if="kind === 'detail'">
          <g class="more1"><path d="M60 73h7v8h-7zM76 73h8v8h-8zM93 73h7v8h-7zM76 44h8v6h-8z" /></g>
          <g class="more2" stroke-width="1.8"><path d="M41 95h78M38 104h84M58 86v9M78 86v9M98 86v9M50 95v9M70 95v9M90 95v9M110 95v9M60 104v10M80 104v10M100 104v10M66 56l-6 10M80 56v10M94 56l6 10M74 24l-6 13M80 24v13M86 24l6 13" /></g>
        </g>
        <g v-else-if="kind === 'dark'" fill="currentColor">
          <g class="more1"><path d="M38 68q12-3 18-14h48q6 11 18 14zM50 40q14-4 20-20h20q6 16 20 20z" /></g>
          <g class="more2"><path d="M34 114l10-28h72l10 28zM60 73h7v8h-7zM76 73h8v8h-8zM93 73h7v8h-7zM76 44h8v6h-8z" /></g>
        </g>
      </svg>
      <div class="mt-2 mx-1.5 relative h-1 rounded-full bg-[#CFC6AF]" aria-hidden="true"><div class="thumb absolute inset-0"><span class="absolute -left-1.5 -top-1 w-3 h-3 rounded-full bg-[#2E2C29]"></span></div></div>
      <div class="mt-1.5 flex justify-between text-xs text-[#6E695F]" aria-hidden="true"><span>{{ TEXT[kind].ends[0] }}</span><span>{{ TEXT[kind].ends[1] }}</span></div>
    </div>
    <p class="text-sm leading-relaxed">{{ TEXT[kind].text }}</p>
  </div>
</template>

<script setup lang="ts">
export type StampHintKind = 'detail' | 'thick' | 'dark'

defineProps<{ kind: StampHintKind }>()
const TEXT: Record<StampHintKind, { ends: [string, string]; text: string }> = {
  detail: { ends: ['少', '多'], text: '往右，窗戶、磚縫這些細節也會描出來。往左，只留主要輪廓。照片比較雜時，往左會乾淨很多。' },
  thick: { ends: ['細', '粗'], text: '往右，每條線變粗。往左，每條線變細。章要縮小用時，粗一點比較清楚。' },
  dark: { ends: ['少', '多'], text: '往右，更多暗的地方會塗滿。往左，留白比較多。' },
}
</script>

<style scoped>
.thumb { animation: slide 2.6s ease-in-out infinite alternate; }
.more1 { animation: show1 2.6s ease-in-out infinite alternate; }
.more2 { animation: show2 2.6s ease-in-out infinite alternate; }
.is-thick .base { animation: grow 2.6s ease-in-out infinite alternate; }
@keyframes slide { 0%, 12% { transform: translateX(0); } 88%, 100% { transform: translateX(100%); } }
@keyframes show1 { 0%, 34% { opacity: 0; } 46%, 100% { opacity: 1; } }
@keyframes show2 { 0%, 62% { opacity: 0; } 76%, 100% { opacity: 1; } }
@keyframes grow { 0%, 12% { stroke-width: 1.2; } 88%, 100% { stroke-width: 5.5; } }
@media (prefers-reduced-motion: reduce) {
  .thumb, .more1, .more2, .is-thick .base { animation: none; }
  .thumb { transform: translateX(100%); }
  .is-thick .base { stroke-width: 5.5; }
}
</style>
