<template>
  <!-- 這一步要幾支手機 -->
  <div class="need" :class="kind">
    <svg viewBox="0 0 54 28" aria-hidden="true">
      <g v-for="[x, y] in at" :key="x" :transform="`translate(${x} ${y})`"><rect width="14" height="24" rx="3" fill="#2E2C29" /><rect x="2" y="3" width="10" height="16" rx="1" fill="#fff" /></g>
      <path v-if="kind === 'pass'" d="M22 14h24m-7-7l7 7-7 7" fill="none" stroke="#2E2C29" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      <template v-if="kind === 'table'"><path d="M4 26h46" stroke="#2E2C29" stroke-width="3" stroke-linecap="round" /><circle cx="9" cy="15" r="4.5" fill="#2E2C29" /><circle cx="45" cy="15" r="4.5" fill="#2E2C29" /></template>
    </svg>
    <span>{{ { own: '每人看自己的手機', pass: '一支手機，輪流傳', table: '一支手機，放桌上一起看', solo: '一支手機，自己玩' }[kind] }}<small v-if="note">{{ note }}</small></span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ kind: 'own' | 'pass' | 'table' | 'solo'; note?: string }>()
const at = computed(() => ({ own: [[2, 2], [20, 2], [38, 2]], pass: [[3, 2]], table: [[20, 0]], solo: [[20, 2]] })[props.kind])
</script>
