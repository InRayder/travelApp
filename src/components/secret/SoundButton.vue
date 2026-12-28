<template>
  <button type="button" class="w-11 h-11 p-2.5 shrink-0" :aria-label="mute ? '打開聲音' : '關掉聲音'" @click="toggleMute"><i class="block" v-html="speaker(mute)"></i></button>
</template>

<script setup lang="ts">
import { speaker } from './art'
import { mute, toggleMute } from './sound'
</script>
