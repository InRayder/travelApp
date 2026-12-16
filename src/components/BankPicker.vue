<template>
  <!-- 銀行選單：點開列出常用銀行，輸入中文或代碼即時篩選；也可以直接打不在清單裡的銀行。清單直接展開在下方（放在可捲動的視窗裡也不會被裁掉） -->
  <div ref="root" class="relative min-w-0">
    <input
      :value="open ? query : modelValue"
      class="w-full min-w-0 h-10 px-3 pr-7 rounded-xl border text-sm"
      :class="inputClass"
      placeholder="選擇銀行（可打代碼或名稱篩選）"
      role="combobox"
      :aria-expanded="open"
      autocomplete="off"
      :data-test="dataTest"
      @focus="openList"
      @input="onInput"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter="e => shouldSubmitOnEnter(e) && pickActive()"
      @keydown.esc="close"
      @blur="onBlur"
    />
    <font-awesome-icon icon="fa-solid fa-chevron-down" class="absolute right-2.5 top-5 -translate-y-1/2 text-[10px] text-gray-400 pointer-events-none" />
    <ul
      v-if="open && results.length"
      class="mt-1 max-h-48 overflow-y-auto rounded-xl border border-[#E5DFCE] bg-white shadow-sm py-1"
      role="listbox"
    >
      <li
        v-for="(b, i) in results" :key="b.code" role="option" :aria-selected="i === active"
        class="px-3 py-2 text-sm cursor-pointer flex gap-2"
        :class="i === active ? 'bg-[#F6F3EA]' : ''"
        :data-test="`bank-option-${b.code}`"
        @mousedown.prevent="pick(b)"
      >
        <span class="tabular-nums text-gray-500">{{ b.code }}</span><span>{{ b.name }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { shouldSubmitOnEnter } from '../utils/ime'
import { computed, ref } from 'vue'
import { searchBanks, bankText, type TwBank } from '../data/twBanks'

withDefaults(defineProps<{ modelValue?: string; inputClass?: string; dataTest?: string }>(), {
  modelValue: '', inputClass: 'border-[#E5DFCE] bg-white', dataTest: undefined
})
const emit = defineEmits<{ (e: 'update:modelValue', v: string): void }>()

const root = ref<HTMLElement | null>(null)
const open = ref(false)
const query = ref('')
const active = ref(0)
const results = computed(() => searchBanks(query.value))

function openList() {
  // 已選的值是「822 中國信託」這種格式時，打開清單先顯示全部
  query.value = ''
  active.value = 0
  open.value = true
}
function onInput(e: Event) {
  query.value = (e.target as HTMLInputElement).value
  active.value = 0
  open.value = true
  // 允許填清單外的銀行：直接把打的字當作值
  emit('update:modelValue', query.value)
}
function move(d: number) {
  if (!open.value) { openList(); return }
  const n = results.value.length
  if (n) active.value = (active.value + d + n) % n
}
function pick(b: TwBank) {
  emit('update:modelValue', bankText(b))
  close()
}
function pickActive() {
  const b = results.value[active.value]
  if (open.value && b) pick(b)
}
function close() { open.value = false }
function onBlur() { close() }
defineExpose({ root })
</script>
