<template>
  <!-- 改了會不會動到旅伴：實心＝大家的，空心＝我的。沒有其他人加入時不顯示，點了看說明 -->
  <button v-if="scopeVisible" type="button" class="scope relative shrink-0 inline-flex rounded-full" :data-scope="kind" :aria-label="`${SCOPES[kind].name}，看說明`" @click.stop="scopeSheet = kind"><ScopeChip :kind="kind" /></button>
</template>
<script setup lang="ts">
import ScopeChip from './ScopeChip.vue'
import { SCOPES, scopeSheet, scopeVisible, type Scope } from '../../composables/useScope'
defineProps<{ kind: Scope }>()
</script>
<style scoped>.scope::after { content: ''; position: absolute; inset: -8px -2px }</style>
