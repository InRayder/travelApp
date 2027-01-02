<template>
  <!-- 想去、都可以、不想去 -->
  <div class="grid grid-cols-3 gap-2" role="group" aria-label="想不想去">
    <button v-for="o in OPTS" :key="o.id" type="button" class="opt" :class="[big ? 'is-big' : '', on(o.id) ? o.tone : '']" :aria-pressed="on(o.id)" :data-test="`vote-${o.id}`" @click.stop="emit('pick', o.id)">
      <font-awesome-icon :icon="o.icon" :class="o.ink" />{{ o.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { wants, type Pick } from '../../services/ideaPool'

const props = defineProps<{ mine: Pick | null; big?: boolean }>()
const emit = defineEmits<{ pick: [p: 'love' | 'ok' | 'no'] }>()
const OPTS = [
  { id: 'love', label: '想去', icon: 'fa-solid fa-heart', ink: 'text-[#C0394B]', tone: '!bg-[#FFC9CD]' },
  { id: 'ok', label: '都可以', icon: 'fa-regular fa-circle', ink: 'text-[#23567F]', tone: '!bg-[#CFE0F2]' },
  { id: 'no', label: '不想去', icon: 'fa-solid fa-xmark', ink: 'text-[#5A4B82]', tone: '!bg-[#DCD5EA]' },
] as const
const on = (id: string) => id === 'love' ? wants(props.mine) : props.mine === id
</script>

<style scoped>
.opt { min-height: 48px; display: flex; align-items: center; justify-content: center; gap: 7px; border-radius: 15px; background: #F3ECDA; color: #2E2C29; font-size: 15px; font-weight: 900; }
.opt.is-big { min-height: 80px; flex-direction: column; gap: 5px; border-radius: 21px; background: #fff; font-size: 17px; }
.is-big :deep(svg) { font-size: 23px; }
</style>
