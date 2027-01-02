<template>
  <!-- 黃色提示：登機證先到航空公司 App 加進錢包 -->
  <div class="p-3.5 rounded-[18px] bg-[#FFF3CC] border-[1.5px] border-[#E6B422] flex items-start gap-3 text-[#2E2C29]">
    <font-awesome-icon icon="fa-solid fa-plane" class="mt-1 text-lg" />
    <p class="flex-1 min-w-0"><b class="block text-base">{{ title }}</b><span class="text-[13px] leading-relaxed text-[#55504A]"><slot /></span></p>
  </div>
</template>

<script setup lang="ts">
defineProps<{ title: string }>()
</script>
