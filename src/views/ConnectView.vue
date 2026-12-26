<template>
  <ConnectorConsent v-if="consent" />
  <TripProposals v-else />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import ConnectorConsent from '../components/connector/ConnectorConsent.vue'
import TripProposals from '../components/connector/TripProposals.vue'

/** 從 Claude、ChatGPT 按「連接」過來的網址會帶 client_id；其他情況是看它們提的修改 */
const route = useRoute()
const consent = computed(() => 'client_id' in route.query)
</script>
