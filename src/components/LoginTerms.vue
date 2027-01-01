<template>
  <!-- 每個登入、連接的按鈕下面都放這一句。條款滑出來看，不會離開現在的步驟 -->
  <p class="text-xs leading-relaxed text-[#6E695F]" data-test="login-terms">
    {{ action }}代表你同意<LegalLink page="terms" class="font-bold underline underline-offset-2">使用條款</LegalLink>，也看過<LegalLink page="privacy" class="font-bold underline underline-offset-2">隱私權政策</LegalLink>。<slot />
  </p>
</template>

<script setup lang="ts">
import LegalLink from './LegalLink.vue'

withDefaults(defineProps<{ action?: string }>(), { action: '登入' })
</script>
