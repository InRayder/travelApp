<template>
  <!-- 儲存鈕上面那一行：這次存了會動到誰 -->
  <p v-if="scopeVisible" class="flex items-center gap-2 text-[13px] font-bold text-[#55504A]"><ScopeMark :kind="kind" /><span class="min-w-0" data-test="scope-save">{{ saveText(kind) }}</span></p>
</template>
<script setup lang="ts">
import ScopeMark from './ScopeMark.vue'
import { saveText, scopeVisible, type Scope } from '../../composables/useScope'
defineProps<{ kind: Scope }>()
</script>
