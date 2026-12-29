<template>
  <!-- 一個角色一章的本子：故事裡換一次時間，就換一張紙 -->
  <div class="flow">
    <div v-for="(p, i) in parts" :key="i" class="sheet" :class="p.k">
      <h4 v-if="p.when" class="era" :class="p.k">{{ p.when }}</h4>
      <p v-for="(l, j) in p.lines" :key="j" :class="l.shy ? 'shy' : ''"><b v-if="l.shy">不想說的事</b>{{ l.t }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { LongPlay } from '../../../../shared/longBook'
import { bookParts } from '../../../utils/longGame'

const props = defineProps<{ book: LongPlay; r: number; c: number }>()
const parts = computed(() => bookParts(props.book, props.r, props.c))
</script>
