<template>
  <!-- 編輯一站：吃的是哪一種。平常只有一行，點開才選 -->
  <div class="border border-[#E9DDB4] bg-[#FFFBEF] rounded-xl" data-test="food-field">
    <button type="button" class="w-full min-h-12 px-3 py-2 flex items-center gap-2.5 text-left" :aria-expanded="open" data-test="food-open" @click="open = !open">
      <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的圖 -->
      <svg v-if="food" viewBox="0 0 48 48" aria-hidden="true" class="w-8 h-8 shrink-0" v-html="FOOD_ARTS[food]"></svg>
      <span v-else class="w-8 h-8 shrink-0 rounded-lg border border-dashed border-[#C9BF9F]"></span>
      <span class="flex-1 min-w-0">
        <span class="block text-xs font-bold text-[#8A6A06]">美食類型</span>
        <span class="block text-sm font-bold text-[#33312D] truncate">{{ food ? foodName(food) : modelValue === 'none' ? '都不是' : '還沒有類型' }}<span v-if="food && !modelValue" class="text-xs font-normal text-[#6E695F]">・照店名自動判斷</span></span>
      </span>
      <span class="text-xs font-bold text-[#8A6A06]">{{ open ? '收起' : '更改' }}</span>
    </button>
    <div v-if="open" class="px-3 pb-3" role="radiogroup" aria-label="美食類型">
      <div class="grid grid-cols-2 gap-1.5 mb-1.5">
        <button type="button" role="radio" :aria-checked="!modelValue" class="opt h-11 px-2" :class="{ on: !modelValue }" data-test="food-auto" @click="pick(undefined)">自動判斷<span class="font-normal opacity-75">（{{ guess ? foodName(guess) : '看不出來' }}）</span></button>
        <button type="button" role="radio" :aria-checked="modelValue === 'none'" class="opt h-11 px-2" :class="{ on: modelValue === 'none' }" data-test="food-none" @click="pick('none')">都不是</button>
      </div>
      <div class="grid grid-cols-4 gap-1.5">
        <button v-for="k in FOOD_KINDS" :key="k.id" type="button" role="radio" :aria-checked="modelValue === k.id" class="opt flex flex-col items-center gap-0.5 pt-1.5 pb-1" :class="{ on: modelValue === k.id }" :data-test="`food-${k.id}`" @click="pick(k.id)">
          <!-- eslint-disable-next-line vue/no-v-html -- App 自己畫的圖 -->
          <svg viewBox="0 0 48 48" aria-hidden="true" class="w-9 h-9" v-html="FOOD_ARTS[k.id]"></svg>{{ k.name }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { FOOD_ARTS } from '../../data/foodIcons'
import { FOOD_KINDS, foodName } from '../../data/foodKinds'
import type { Event } from '../../stores/types'
import { foodOf, guessFood } from '../../utils/foodKind'

const props = defineProps<{ modelValue?: Event['dish']; title: string }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: Event['dish']): void }>()

const open = ref(false)
const guess = computed(() => guessFood({ title: props.title, category: 'food' }))
const food = computed(() => foodOf({ title: props.title, category: 'food', dish: props.modelValue }))
const pick = (v: Event['dish']) => { emit('update:modelValue', v); open.value = false }
</script>

<style scoped>
.opt { border: 1.5px solid #E5DFCE; border-radius: 12px; background: #fff; color: #55504A; font-size: 12px; font-weight: 700; line-height: 1.3; }
.opt.on { border-color: #B98A0C; background: #FFF6D8; color: #2E2C29; box-shadow: inset 0 0 0 1px #B98A0C; }
.opt:focus-visible { outline: 2px solid #2E2C29; outline-offset: 2px; }
</style>
