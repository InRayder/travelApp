<template>
  <!-- 只有自己能看的人設 -->
  <div class="sheet"><dl><template v-for="[k, v] in rows" :key="k"><dt>{{ k }}</dt><dd>{{ v }}</dd></template></dl></div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { LongPlay } from '../../../../shared/longBook'
import { ROLES } from '../../../utils/longGame'

const props = defineProps<{ book: LongPlay; r: number }>()
const rows = computed(() => { const m = props.book.me[props.r]; return [['這趟想做的事', m.goal], ['放不下的事', m.worry], ['說話的樣子', m.speak], ...ROLES.filter(x => x !== props.r).map((x, i) => [`你怎麼看${props.book.roles[x]}`, m.eyes[i]])] })
</script>
