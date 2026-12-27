<template>
  <ol class="grid grid-cols-2 lg:grid-cols-4 gap-3">
    <li v-for="s in STEPS" :key="s.text"><svg viewBox="0 0 200 130" class="w-full block rounded-2xl bg-[#F3ECDA]" aria-hidden="true" v-html="s.art"></svg><p class="mt-1.5 text-[15px] leading-snug">{{ s.text }}</p></li>
  </ol>
</template>

<script setup lang="ts">
const STEPS = [
  { text: '照虛線折出八格，再攤平。', art: '<rect x="30" y="16" width="140" height="98" fill="#fff" stroke="#2E2C29" stroke-width="2"/><path d="M65 16v98M100 16v98M135 16v98M30 65h140" stroke="#2E2C29" stroke-width="1.6" stroke-dasharray="5 4"/>' },
  { text: '左右對折，從折起來那邊沿紅線剪到一半。', art: '<path d="M65 16h70v98H65z" fill="#fff" stroke="#2E2C29" stroke-width="2"/><path d="M65 16v98" stroke="#2E2C29" stroke-width="5"/><path d="M65 65h34" stroke="#D23F45" stroke-width="4"/><path d="M100 65h35M100 16v98" stroke="#2E2C29" stroke-width="1.4" stroke-dasharray="5 4"/><g fill="none" stroke="#D23F45" stroke-width="3.5"><circle cx="30" cy="53" r="7"/><circle cx="30" cy="77" r="7"/><path d="M36 57l26 13M36 73l26-13"/></g>' },
  { text: '攤開後上下對折，兩手往中間推，剪開的地方會張開。', art: '<path d="M24 48h152v44H24z" fill="#fff" stroke="#2E2C29" stroke-width="2"/><path d="M62 48l38-22 38 22-38 14z" fill="#F7DFA0" stroke="#2E2C29" stroke-width="2"/><path d="M62 48v44M100 62v30M138 48v44" stroke="#2E2C29" stroke-width="1.5"/><path d="M4 70h14m-6-6l6 6-6 6M196 70h-14m6-6l-6 6 6 6" stroke="#D23F45" stroke-width="3" fill="none"/>' },
  { text: '封面朝外合起來，就是一本小書。', art: '<path d="M66 18h62a4 4 0 0 1 4 4v86a4 4 0 0 1-4 4H66z" fill="#D23F45" stroke="#2E2C29" stroke-width="2"/><path d="M132 24l6 3v86l-10-1" fill="#fff" stroke="#2E2C29" stroke-width="2"/><rect x="76" y="32" width="46" height="22" fill="#fff"/><path d="M74 18v94" stroke="#0004" stroke-width="2"/>' },
]
</script>
