<template>
  <!-- 大家都能看的人設 -->
  <div class="flow">
    <div v-for="(m, r) in book.me" :key="r" class="who">
      <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的角色 -->
      <div class="top"><i v-html="longFace(book, r)"></i><div><h3>{{ book.roles[r] }}<small v-if="names" class="ml-2 text-[15px] font-normal text-[#C3D0D6]">{{ names[r] }}</small></h3><p class="leading-normal">{{ book.who[r] }}</p></div></div>
      <dl><dt>個性</dt><dd>{{ m.temper }}</dd><dt>說話</dt><dd>{{ m.speak }}</dd><dt>隨身帶著</dt><dd>{{ m.carry }}</dd></dl>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { LongPlay } from '../../../../shared/longBook'
import { longFace } from './art'

defineProps<{ book: LongPlay; /** 誰演的 */ names?: string[] }>()
</script>
