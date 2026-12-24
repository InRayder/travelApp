<template>
  <!-- 選類型：自動判斷、不算，和 20 種圖示 -->
  <div role="radiogroup" aria-label="地點類型" data-test="kind-grid">
    <div class="grid grid-cols-2 gap-1.5 mb-1.5">
      <button type="button" role="radio" :aria-checked="!modelValue" class="kg-opt h-10 px-2" :class="{ on: !modelValue }" data-test="kind-auto" @click="emit('update:modelValue', undefined)">
        自動判斷<span class="font-normal opacity-75">（{{ guess ? kindName(guess) : '看不出來' }}）</span>
      </button>
      <button type="button" role="radio" :aria-checked="modelValue === 'none'" class="kg-opt h-10 px-2" :class="{ on: modelValue === 'none' }" data-test="kind-none" @click="emit('update:modelValue', 'none')">都不是</button>
    </div>
    <div class="grid grid-cols-4 min-[380px]:grid-cols-5 gap-1.5">
      <button v-for="k in PLACE_KINDS" :key="k.id" type="button" role="radio" :aria-checked="modelValue === k.id"
        class="kg-opt flex flex-col items-center gap-0.5 pt-1.5 pb-1" :class="{ on: modelValue === k.id }" :data-test="`kind-${k.id}`" @click="emit('update:modelValue', k.id)">
        <KindIcon :kind="k.id" class="w-9 h-9" />{{ k.name }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { kindName, PLACE_KINDS, type PlaceKind } from '../../data/placeKinds'
import KindIcon from './KindIcon.vue'

defineProps<{ modelValue?: PlaceKind | 'none'; guess: PlaceKind | null }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: PlaceKind | 'none' | undefined): void }>()
</script>

<style scoped>
.kg-opt { border: 1.5px solid #E5DFCE; border-radius: 12px; background: #fff; color: #55504A; font-size: 12px; font-weight: 700; line-height: 1.3; }
.kg-opt.on { border-color: #B98A0C; background: #FFF6D8; color: #2E2C29; box-shadow: inset 0 0 0 1px #B98A0C; }
.kg-opt:focus-visible { outline: 2px solid #2E2C29; outline-offset: 2px; }
</style>
