<template>
  <!-- 清單的兩份：我的、大家的 -->
  <div>
    <div role="tablist" aria-label="看哪一份清單" class="grid grid-cols-2 gap-2">
      <button v-for="s in sides" :key="s.id" type="button" role="tab" :aria-selected="modelValue === s.id" :data-test="`list-${s.id}`"
        class="h-[50px] rounded-2xl border-2 flex items-center justify-center gap-2 text-[16px] font-bold"
        :class="modelValue === s.id ? s.on : 'bg-[#F2ECDD] border-transparent text-[#6E695F]'" @click="emit('update:modelValue', s.id)">
        <font-awesome-icon :icon="s.icon" class="text-sm" />{{ s.name }}<span class="text-[15px] tabular-nums">{{ s.done }}/{{ s.total }}</span>
      </button>
    </div>
    <p class="mt-1.5 px-1 text-[13px] text-[#55504A]" data-test="list-note">{{ modelValue === 'mine' ? '只有你看得到，旅伴有自己的一份' : `你打的勾，${companionText}那邊也會勾起來` }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { companionText, SCOPES } from '../../composables/useScope'
import { useTripStore } from '../../stores/trip'

type Side = 'mine' | 'all'
defineProps<{ modelValue: Side }>()
const emit = defineEmits<{ 'update:modelValue': [side: Side] }>()
const store = useTripStore()
const sides = computed(() => (['mine', 'all'] as const).map(id => {
  const s = SCOPES[id === 'mine' ? 'me' : 'all'], items = store.checklists.filter(c => !!c.mine === (id === 'mine')).flatMap(c => c.items)
  return { id, name: s.name, icon: s.icon, on: s.box, done: items.filter(i => i.checked).length, total: items.length }
}))
</script>
