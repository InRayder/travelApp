<template>
  <!-- 選一個人 -->
  <div class="faces" :class="people.length === 2 || people.length === 4 ? 'two' : ''" role="group" :aria-label="label">
    <button v-for="p in people" :key="p.uid" type="button" class="face" :aria-pressed="p.uid === modelValue" :disabled="off?.includes(p.uid)" :data-test="`face-${p.uid}`" @click="emit('update:modelValue', p.uid)">
      <i v-html="doll(p.look)"></i><span>{{ self === p.uid ? '自己' : p.name }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { doll } from './art'
import type { Player } from './players'

defineProps<{ people: Player[]; modelValue?: string; off?: string[]; self?: string; label?: string }>()
const emit = defineEmits<{ 'update:modelValue': [uid: string] }>()
</script>
