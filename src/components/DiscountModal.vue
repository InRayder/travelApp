<template>
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end justify-center pointer-events-none md:items-center md:p-6" :style="{ zIndex }">
      <div class="absolute inset-0 bg-black/30 pointer-events-auto transition-opacity" @click="emit('close')"></div>
      <div class="bg-white rounded-2xl w-[90%] max-w-sm p-6 md:max-w-md md:rounded-3xl shadow-2xl transform transition-all relative overflow-hidden pointer-events-auto">
        <div class="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-red-400 to-pink-500"></div>
        
        <h3 class="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
          <font-awesome-icon icon="fa-solid fa-tags" class="text-red-500" />
          這一站的優惠
        </h3>

        <div class="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
          <div v-if="discounts && discounts.length > 0" class="space-y-2">
            <DiscountItem v-for="(disc, idx) in discounts" :key="idx" :discount="disc" />
          </div>
          <div v-else class="text-center text-gray-400 py-4 text-sm bg-gray-50 rounded-xl border border-dashed border-gray-200">
            還沒有優惠
          </div>
        </div>

        <button @click="emit('close')" class="mt-6 w-full py-3 rounded-xl bg-gray-100 text-gray-600 font-bold hover:bg-gray-200 transition-colors">關閉</button>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">

import { toRef } from 'vue'
import type { EventDiscount } from '../stores/types'
import DiscountItem from './savings/DiscountItem.vue'
import { useDynamicZIndex } from '../composables/useZIndex'

const props = defineProps<{
  isOpen: boolean
  discounts: EventDiscount[] | undefined
}>()

const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))

const emit = defineEmits(['close'])
</script>
