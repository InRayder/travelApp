<template>
  <!-- 交通票券：按了直接出示。外框 44px 好按，看到的比較小 -->
  <span class="shrink-0">
    <button type="button" class="min-w-11 h-11 flex items-center justify-end" :aria-label="`出示${pass.name}`" data-test="pass-button" @click.stop="open = true">
      <span class="h-8 px-3 rounded-xl bg-[#E6B422] text-[#2E2C29] text-[13.5px] font-extrabold flex items-center gap-1.5 whitespace-nowrap max-w-32">
        <font-awesome-icon icon="fa-solid fa-ticket" class="text-xs" /><span class="truncate">{{ short ? '票券' : label }}</span>
      </span>
    </button>
    <Teleport to="body"><PassDisplayModal v-if="open" :isOpen="open" :pass="pass" @close="open = false" /></Teleport>
  </span>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TransportPass } from '../../stores/types'
import PassDisplayModal from '../PassDisplayModal.vue'

const props = defineProps<{ pass: TransportPass; short?: boolean }>()
const open = ref(false)
/** 名稱常常很長（福岡市地鐵一日券），只留是哪一種券，完整名稱打開就看得到 */
const label = computed(() => props.pass.name.length > 6 ? /[一二三四五六七\d]+日[券票]|周遊[券票]|Pass$/i.exec(props.pass.name)?.[0] || props.pass.name : props.pass.name)
</script>
