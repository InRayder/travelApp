<template>
  <!-- 大卡片的插圖：整張寬度都看得到，站在按鈕上面。卡片比圖高時，上面露出天空，下面把圖最底下那一排拉長當地面。
       放在按鈕那一塊裡面，按鈕多一排，圖就跟著往上 -->
  <svg aria-hidden="true" viewBox="0 489 600 .8" preserveAspectRatio="none" class="ground" v-html="art"></svg>
  <svg aria-hidden="true" viewBox="0 0 600 490" preserveAspectRatio="xMidYMax slice" class="scene" data-test="card-scene" v-html="art"></svg>
</template>

<script setup lang="ts">
defineProps<{ art: string }>()
</script>

<style scoped>
/* --card-h 是卡片高度，cqw 是卡片寬度的 1%（PhoneToday 的 .card）。
 * 14cqw：阿琵腳下的地面被按鈕蓋住的部分；57cqw：阿琵的頭到圖底的高度，上面留 160px 給標題。卡片矮就貼齊底部 */
.scene, .ground { --up: max(0px, min(100% - 14cqw, var(--card-h) - 160px - 57cqw)); position: absolute; left: 0; width: 100%; pointer-events: none; }
/* 上面不裁：水族館的光束要一路照到卡片頂端。左右和下面照裁 */
.scene { bottom: var(--up); height: min(81.67cqw, var(--card-h) - 60px); overflow: visible; clip-path: inset(-1000px 0 0); }
/* 只有一排顏色，不用動。跟著動的話，手機要多畫一份拉得很長的圖層，左右滑會閃 */
.ground :deep(*) { animation: none !important; }
/* 往上多蓋 4px，接縫才不會透出底色 */
.ground { bottom: 0; height: calc(var(--up) + 4px); }
</style>
