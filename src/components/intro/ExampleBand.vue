<template>
  <!-- 還在看範例行程（第一次用的人才有） -->
  <div class="h-[52px] pl-4 pr-1 rounded-2xl bg-[#2E2C29] text-white text-[15px] font-bold flex items-center gap-4 md:shadow-lg" data-test="example-band">
    <span class="flex-1 whitespace-nowrap">這是範例行程</span>
    <RouterLink to="/plan" class="h-11 px-4 rounded-xl bg-[#E6B422] text-[#2E2C29] grid place-items-center whitespace-nowrap" data-test="example-own">換成我的</RouterLink>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>
