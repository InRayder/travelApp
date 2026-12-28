<template>
  <!-- 今天的星星怎麼來的 -->
  <div v-if="end" class="stage" data-test="secret-stars">
    <div class="sky" v-html="sky"></div>
    <h2 class="text-2xl font-black mb-4">{{ title || '今天的星星' }}</h2>
    <ul class="lines">
      <li v-for="p in list" :key="p.uid"><i class="contents" v-html="doll(p.look, end.who.includes(p.uid))"></i><span class="truncate font-bold">{{ p.name }}</span><span class="big">{{ end.stars[p.uid] || 0 }} <span class="star !text-[#F2C94C]">★</span></span>
        <span class="track"><i :style="{ width: `${(end.stars[p.uid] || 0) / max * 100}%` }"></i></span><small>{{ (end.lines[p.uid] || []).map(l => `${l.t} ${l.n}`).join('、') || '今天沒有拿到星星' }}</small></li>
    </ul>
    <p v-for="(f, u) in end.fakes" :key="u" class="mt-4">「{{ f }}」是{{ day.names[u] }}放的煙霧彈。</p>
    <p v-if="box" class="mt-4">{{ day.names[box] }}明天有補給箱：第一條線索打開後，會先看到第二條。</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { nextBox } from '../../services/secret'
import { hasTasks, type SecretDay } from '../../utils/secret'
import { doll } from './art'
import { nightSky } from './films'
import { playersOf } from './players'

const props = defineProps<{ day: SecretDay; title?: string }>()
const sky = nightSky(), end = computed(() => props.day.end), box = computed(() => hasTasks(props.day) ? nextBox(props.day) : '')
const list = computed(() => playersOf(props.day).sort((a, b) => (end.value?.stars[b.uid] || 0) - (end.value?.stars[a.uid] || 0)))
const max = computed(() => Math.max(1, ...Object.values(end.value?.stars || {})))
</script>
