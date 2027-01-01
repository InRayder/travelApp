<template>
  <!-- App 裡所有通往條款的連結都用這個。按住 Ctrl、⌘ 或中鍵還是能開新分頁 -->
  <a :href="`/legal/${page}`" :data-test="`legal-link-${page}`" @click="go"><slot /></a>
</template>

<script setup lang="ts">
import { openLegal } from '../composables/useLegal'
import type { LegalPage } from '../data/legal'

const props = defineProps<{ page: LegalPage }>()
const go = (e: MouseEvent) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return
  e.preventDefault()
  openLegal(props.page)
}
</script>
