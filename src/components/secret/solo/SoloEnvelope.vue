<template>
  <!-- 信封：點一下蠟封就打開，過一下子換成信 -->
  <div class="letter" :class="{ seen }">
    <div class="desk">
      <button type="button" class="env" aria-label="打開信封" data-test="solo-unseal" @click="unseal">
        <span class="back" v-html="envBack"></span><span class="flap" v-html="envFlap"></span><span class="paper"></span><span class="pocket" v-html="envPocket"></span><span class="seal" v-html="seal"></span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { envBack, envFlap, envPocket, waxSeal } from '../art'
import { ringLetter } from '../sound'

const emit = defineEmits<{ open: [] }>()
const seen = ref(false), seal = waxSeal()
let t = 0
onBeforeUnmount(() => clearTimeout(t))
function unseal() {
  if (seen.value) return
  seen.value = true
  ringLetter()
  t = window.setTimeout(() => emit('open'), 1250)
}
</script>
