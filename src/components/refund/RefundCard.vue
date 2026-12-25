<template>
  <section class="rounded-[20px] bg-white border border-[#EEE8D8] px-5 py-[18px]" data-test="refund-card">
    <h2 class="text-[17px] font-bold">日本退稅</h2>
    <template v-if="people.length">
      <p class="mt-1 text-[15px]" data-test="refund-line">{{ line }}</p>
      <button type="button" class="mt-3 w-full h-11 rounded-xl bg-[#1F5A3A] text-white font-bold" data-test="refund-open" @click="emit('open')">打開退稅清單</button>
    </template>
    <template v-else>
      <p class="mt-1 text-sm text-[#55504A] leading-relaxed">結帳時辦了免稅，記帳就勾「回國要退稅」。回國那天照清單辦，不會漏掉。</p>
      <button type="button" class="mt-1 min-h-11 text-sm font-bold text-[#1F5A3A]" data-test="refund-open" @click="emit('open')">看怎麼辦</button>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRefunds } from './useRefunds'

const emit = defineEmits<{ open: [] }>()
const { people, total } = useRefunds()
const line = computed(() => {
  const t = total.value
  if (t.todo) return `${t.todo} 張收據，回國那天要給海關確認`
  if (t.waiting) return `海關都確認了，${t.waiting} 張等退款`
  return `都退好了，一共收到 ¥${t.got.toLocaleString()}`
})
</script>
