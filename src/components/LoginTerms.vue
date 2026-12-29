<template>
  <!-- 每個登入、連接的按鈕下面都放這一句。開新分頁，不會離開現在的步驟 -->
  <p class="text-xs leading-relaxed text-[#6E695F]" data-test="login-terms">
    {{ action }}代表你同意<a href="/legal/terms" target="_blank" class="font-bold underline underline-offset-2">使用條款</a>，也看過<a href="/legal/privacy" target="_blank" class="font-bold underline underline-offset-2">隱私權政策</a>。<slot />
  </p>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ action?: string }>(), { action: '登入' })
</script>
