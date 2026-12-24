<template>
  <!-- 印章上的字、外框、印泥色：做新的和改舊的共用 -->
  <div class="flex flex-col gap-4">
    <div>
      <label class="block text-sm font-bold mb-1.5" for="stamp-name">章上的字</label>
      <input id="stamp-name" :value="modelValue.name" type="text" :maxlength="MAX_STAMP_NAME" placeholder="例如：門司港" class="w-full h-11 px-3 rounded-xl border border-[#EDE6D3] bg-white"
        data-test="stamp-name" @input="set({ name: ($event.target as HTMLInputElement).value })" />
      <div v-if="suggestions?.length" class="mt-2 flex gap-2 overflow-x-auto no-scrollbar" aria-label="從行程挑">
        <button v-for="s in suggestions" :key="s.title" type="button" class="shrink-0 h-9 px-3 rounded-full bg-[#F1EDE2] text-sm" data-test="stamp-suggest" @click="emit('pick', s)">{{ s.title }}</button>
      </div>
    </div>
    <div>
      <label class="block text-sm font-bold mb-1.5" for="stamp-date">日期</label>
      <input id="stamp-date" :value="modelValue.date" type="date" class="w-full h-11 px-3 rounded-xl border border-[#EDE6D3] bg-white" data-test="stamp-date" @input="set({ date: ($event.target as HTMLInputElement).value })" />
      <p v-if="modelValue.frame === 'none'" class="mt-1 text-xs text-[#6E695F]">無框的章不會印字和日期，只用來找印章。</p>
    </div>
    <div>
      <div class="text-sm font-bold mb-1.5">外框</div>
      <div class="flex bg-[#F1EDE2] p-1 rounded-xl" role="radiogroup" aria-label="外框">
        <button v-for="f in STAMP_FRAMES" :key="f.id" type="button" role="radio" :aria-checked="modelValue.frame === f.id" class="flex-1 h-10 rounded-lg text-sm font-bold" :class="modelValue.frame === f.id ? 'bg-white shadow-sm' : 'text-[#6E695F]'"
          :data-test="`stamp-frame-${f.id}`" @click="set({ frame: f.id })">{{ f.label }}</button>
      </div>
    </div>
    <div>
      <div class="text-sm font-bold mb-1.5">印泥</div>
      <div class="flex gap-3" role="radiogroup" aria-label="印泥">
        <button v-for="c in STAMP_INKS" :key="c.id" type="button" role="radio" :aria-checked="modelValue.ink === c.id" :aria-label="c.label" class="w-11 h-11 rounded-full border-4 border-white"
          :style="{ background: c.id, boxShadow: modelValue.ink === c.id ? '0 0 0 3px #2E2C29' : '0 0 0 1px #D8D2C2' }" :data-test="`stamp-ink-${c.label}`" @click="set({ ink: c.id })"></button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { StampStop } from '../../utils/stampPlace'
import { MAX_STAMP_NAME, STAMP_FRAMES, STAMP_INKS, type StampLook } from '../../utils/stampDraw'

const props = defineProps<{ modelValue: StampLook; suggestions?: StampStop[] }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: StampLook): void; (e: 'pick', s: StampStop): void }>()
const set = (patch: Partial<StampLook>) => emit('update:modelValue', { ...props.modelValue, ...patch })
</script>
