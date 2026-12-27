<template>
  <!-- 攤開的背面：這趟行程的雙六，固定 1188 × 840 -->
  <div class="board">
    <header><b>{{ name }}雙六</b><p>{{ rule }}</p></header>
    <template v-for="(s, i) in squares" :key="i">
      <div v-if="i < squares.length - 1" class="road" :style="road(i)"></div>
      <div class="sq" :class="{ on: i === at }" :style="{ ...spot(i), width: '128px', height: `${size}px`, background: i === 0 || i === squares.length - 1 ? '#F2C94C' : TINTS[s.day % TINTS.length] }" :data-sq="i">
        <KindIcon v-if="s.kind" :kind="s.kind" class="w-11 h-11" />
        <svg v-else-if="s.food" viewBox="0 0 48 48" class="w-11 h-11" aria-hidden="true" v-html="FOOD_ARTS[s.food]"></svg>
        <font-awesome-icon v-else :icon="s.icon" class="fa" />
        <span class="name">{{ s.name }}</span><em v-if="s.say">{{ s.say }}</em>
      </div>
    </template>
    <slot :spot="spot" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { FOOD_ARTS } from '../../data/foodIcons'
import { BOARD_COLS, boardAt, type Square } from '../../utils/booklet'
import KindIcon from '../kind/KindIcon.vue'

const props = defineProps<{ squares: Square[]; name: string; players: number; /** 現在輪到的人在哪格 */ at?: number }>()
const TINTS = ['#F7DFA0', '#CFE3D2', '#CFE0EC', '#F2D0C6', '#E0D5EC', '#EADFC8']
const TOP = 122, COL = 164
const rows = computed(() => Math.ceil(props.squares.length / BOARD_COLS))
const pitch = computed(() => 690 / rows.value)
const size = computed(() => Math.min(190, pitch.value - 28))
const spot = (i: number) => { const { row, col } = boardAt(i); return { left: `${38 + col * COL}px`, top: `${TOP + row * pitch.value}px` } }
const road = (i: number) => {
  const a = boardAt(i), b = boardAt(i + 1), y = TOP + a.row * pitch.value, x = 38 + a.col * COL
  return a.row === b.row
    ? { left: `${38 + Math.min(a.col, b.col) * COL + 128}px`, top: `${y + size.value / 2 - 2}px`, width: `${COL - 128}px`, height: '5px' }
    : { left: `${x + 62}px`, top: `${y + size.value}px`, width: '5px', height: `${pitch.value - size.value}px` }
}
const rule = computed(() => (props.players > 1
  ? `用硬幣當棋子。${props.players} 個人一起比 1 到 3 根手指，加起來除以 3，剩多少走幾格；剛好除得盡就走 3 格。`
  : '用硬幣當棋子。翻車票或收據，看最後一個數字：0 到 3 走 1 格，4 到 6 走 2 格，7 到 9 走 3 格。'))
</script>

<style scoped>
.board { width: 1188px; height: 840px; background: #FFFEFA; color: #2E2C29; position: relative; overflow: hidden; font-weight: 500; line-height: 1.25; text-align: left; }
header { position: absolute; left: 38px; right: 38px; top: 28px; height: 76px; display: flex; align-items: center; gap: 28px; } header b { font-size: 38px; font-weight: 900; line-height: 1.1; white-space: nowrap; } header p { font-size: 17px; line-height: 1.4; }
.sq { position: absolute; border: 2px solid #2E2C29; border-radius: 12px; padding: 9px 6px 6px; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; overflow: hidden; } .sq.on { outline: 7px solid #D23F45; }
.fa { font-size: 32px; height: 40px; margin: 2px 0; } .name { font-size: 15.5px; font-weight: 700; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; } em { font-style: normal; font-size: 14px; color: #9E262C; }
.road { position: absolute; background: #2E2C29; }
</style>
