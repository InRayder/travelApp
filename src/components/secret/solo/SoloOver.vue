<template>
  <!-- 掛在 App.vue：在今天頁按「到了」，信就跳出來 -->
  <div v-if="d && i >= 0" ref="panel" class="sg over" :class="{ letter: !d.l[i].seen }" :style="{ zIndex }" role="dialog" aria-modal="true" aria-label="昨天的旅人的信" tabindex="-1" data-test="solo-over" @keydown.esc="shut">
    <PhoneNeed kind="solo" :note="`${d.l[i].at || '這一站'}的信到了`" />
    <SoloLetter :d="d" :i="i" :now="now" over @go="play" @later="shut" />
    <button v-if="!d.l[i].seen" type="button" class="btn line" @click="shut">等一下再看</button>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useDynamicZIndex } from '../../../composables/useZIndex'
import { soloBox, soloDay } from '../../../services/solo'
import PhoneNeed from '../PhoneNeed.vue'
import SoloLetter from './SoloLetter.vue'
import '../secret.css'
import './solo.css'

const router = useRouter(), now = new Date(), panel = ref<HTMLElement | null>(null)
const d = computed(() => soloDay(now)), i = computed(() => d.value ? d.value.l.findIndex(l => l.star === undefined) : -1)
const { zIndex } = useDynamicZIndex(ref(true))
onMounted(async () => { await nextTick(); panel.value?.focus({ preventScroll: true }) })
const shut = () => { soloBox.open = false }
const play = () => { soloBox.go = true; shut(); void router.push({ path: '/secret', query: { solo: '1' } }) }
</script>
