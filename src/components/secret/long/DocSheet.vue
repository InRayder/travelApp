<template>
  <!-- 一份公用文件，點一下句子畫重點。only：只看畫過重點的 -->
  <div v-if="lines.length" class="sheet" :class="then ? 'p' : ''">
    <h4 v-if="then" class="era">{{ then }}</h4>
    <h4>{{ title }}</h4>
    <button v-for="l in lines" :key="l.id" type="button" class="ln" :aria-pressed="marks.includes(l.id)" @click="emit('mark', l.id)">{{ l.t }}</button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ title: string; then?: string; items: { id: string; t: string }[]; marks: string[]; only?: boolean }>()
const emit = defineEmits<{ mark: [id: string] }>()
const lines = computed(() => props.only ? props.items.filter(l => props.marks.includes(l.id)) : props.items)
</script>
