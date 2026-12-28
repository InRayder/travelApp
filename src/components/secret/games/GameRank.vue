<template>
  <ol class="rank"><li v-for="r in rows" :key="r.p.uid" :class="{ win: r.win }"><i v-html="doll(r.p.look)"></i><span>{{ r.t }}</span><b v-if="r.win">贏</b></li></ol>
</template>

<script setup lang="ts">
import { doll } from '../art'
import type { Player } from '../players'

defineProps<{ rows: { p: Player; t: string; win: boolean }[] }>()
</script>
