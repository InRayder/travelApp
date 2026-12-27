<template>
  <p class="select-none touch-manipulation" data-test="app-version" @click="tap">{{ name }} v{{ pkg.version }}</p>
</template>

<script setup lang="ts">
import pkg from '../../../package.json'
import { openFools } from '../../composables/useFools'

/** 彩蛋：連點 10 次播愚人節影片。看起來就是普通的版本號，不提示 */
defineProps<{ name: string }>()

const TAPS = 10
/** 隔這麼久沒點就重新算，平常不小心碰到不會累積 */
const GAP_MS = 1500
let count = 0
let last = 0

function tap() {
  const now = Date.now()
  count = now - last > GAP_MS ? 1 : count + 1
  last = now
  if (count < TAPS) return
  count = 0
  openFools('egg')
}
</script>
