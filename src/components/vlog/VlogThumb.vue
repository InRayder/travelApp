<template>
  <img v-if="url" :src="url" :class="imgClass" alt="素材縮圖" />
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { getThumbUrl } from '../../services/vlogMedia'

const props = defineProps<{ id?: string; imgClass?: string }>()
const url = ref<string | null>(null)
watch(() => props.id, async id => { url.value = id ? await getThumbUrl(id) : null }, { immediate: true })
</script>
