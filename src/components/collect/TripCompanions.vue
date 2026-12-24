<template>
  <!-- 這趟和誰去：App 沒辦法知道，走完後問一下，拿「和誰一起」的成就 -->
  <section v-if="trips.length" class="rounded-[18px] pp-card px-4 py-3" data-test="companions">
    <div class="flex items-center gap-2">
      <h2 class="flex-1 text-sm font-black">{{ all || !waiting.length ? '每趟和誰去' : '這趟和誰去？' }}</h2>
      <button v-if="all || trips.length > 1 || !waiting.length" type="button" class="h-11 -my-2 px-2 text-sm font-bold underline underline-offset-4" data-test="companions-all" @click="all = !all">{{ all ? '收起' : waiting.length ? '全部行程' : '修改' }}</button>
    </div>
    <div v-for="t in shown" :key="t.id" class="mt-1.5" :data-test="`companion-${t.id}`">
      <p class="text-sm pp-muted">{{ t.title }}・{{ t.start.replace(/-0?/g, '/') }}</p>
      <div class="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" :aria-label="`${t.title}和誰去`">
        <button v-for="o in options(t.group)" :key="o.id" type="button" role="radio" :aria-checked="t.with === o.id" class="h-11 px-3.5 rounded-full border text-sm font-bold" :class="t.with === o.id ? 'pp-dark border-transparent' : 'bg-white/70 border-[#D9CFB4] text-[#33312D]'" :data-test="`with-${o.id}`" @click="emit('pick', t.id, o.id)">{{ o.label }}</button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Companion } from '../../utils/collection'

interface Trip { id: string; title: string; start: string; with?: Companion; group: boolean }
const props = defineProps<{ trips: Trip[] }>()
const emit = defineEmits<{ (e: 'pick', id: string, who: Companion): void }>()
const OPTIONS: { id: Companion; label: string }[] = [{ id: 'solo', label: '一個人' }, { id: 'couple', label: '另一半' }, { id: 'family', label: '家人' }, { id: 'friends', label: '朋友' }, { id: 'none', label: '不記' }]
/** 行程裡有旅伴就不會是一個人 */
const options = (group: boolean) => OPTIONS.filter(o => o.id !== 'solo' || !group)
const all = ref(false)
const waiting = computed(() => props.trips.filter(t => !t.with))
/** 平常一次問一趟；都選過了就只留「修改」 */
const shown = computed(() => (all.value ? props.trips : waiting.value.slice(0, 1)))
</script>
