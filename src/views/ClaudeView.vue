<template>
  <ClaudeConsent v-if="consent" />
  <ClaudeProposals v-else />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import ClaudeConsent from '../components/claude/ClaudeConsent.vue'
import ClaudeProposals from '../components/claude/ClaudeProposals.vue'

/** 從 Claude 按「連接」過來的網址會帶 client_id；其他情況是看 Claude 提的修改 */
const route = useRoute()
const consent = computed(() => 'client_id' in route.query)
</script>
