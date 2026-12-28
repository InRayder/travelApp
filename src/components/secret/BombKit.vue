<template>
  <!-- 工具箱：白天一起討論，三樣帶兩樣 -->
  <section class="box" data-test="bomb-kit">
    <h3 class="font-black">工具箱，三樣只能帶兩樣</h3>
    <p class="text-[15px] text-[#6A645A]">{{ kit.length < 2 ? '大家討論一下，今晚想帶哪兩樣？' : '帶好了，開始拆以前都可以換。再點另一樣會換掉先選的。' }}</p>
    <div class="kit mt-2"><button v-for="(t, i) in KIT" :key="t[0]" type="button" :aria-pressed="kit.includes(i)" :disabled="busy" :data-test="`kit-${i}`" @click="run(() => setKit(day.date, i))"><i v-html="KIT_ART[i]"></i><b>{{ t[0] }}</b><small>{{ t[1] }}</small></button></div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { setKit } from '../../services/secret'
import type { SecretDay } from '../../utils/secret'
import { KIT } from '../../utils/secretBomb'
import { KIT_ART } from './art'
import { useAct } from './useAct'

const props = defineProps<{ day: SecretDay }>()
const { busy, run } = useAct()
const kit = computed(() => props.day.kit || [])
</script>
