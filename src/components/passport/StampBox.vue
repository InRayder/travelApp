<template>
  <!-- 印章盒：用照片做的旅遊印章 -->
  <section class="flex flex-col gap-4" data-test="stamp-box">
    <div v-if="stampBox.error" class="rounded-[18px] pp-card px-5 py-6 text-sm" role="alert">{{ stampBox.error }}</div>
    <div v-else-if="stampBox.loaded && !stampBox.list.length" class="rounded-[18px] pp-card px-5 py-8 text-center" data-test="stamp-box-empty">
      <font-awesome-icon icon="fa-solid fa-stamp" class="text-3xl pp-accent" />
      <h2 class="mt-3 font-bold">把去過的地方做成印章</h2>
      <p class="mt-1 text-sm pp-muted">選一張塔、城或鳥居的照片，就會變成線條印章。</p>
      <button type="button" class="mt-4 h-12 px-6 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold" data-test="stamp-add" @click="making = true">做第一顆</button>
    </div>
    <template v-else-if="stampBox.loaded">
      <button type="button" class="h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold" data-test="stamp-add" @click="making = true"><font-awesome-icon icon="fa-solid fa-plus" class="mr-1.5" />做一顆印章</button>
      <!-- 有標地點的印章放在地圖上 -->
      <div v-if="placed.length" class="h-64 rounded-[18px] overflow-hidden pp-card" data-test="stamp-box-map"><StampMap :stamps="placed" @open="openId = $event" /></div>
      <ul class="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <li v-for="s in stampBox.list" :key="s.id">
          <button type="button" class="w-full rounded-[18px] pp-card p-3 text-center" data-test="stamp-item" @click="openId = s.id">
            <img :src="s.image" alt="" class="w-full aspect-square" />
            <span class="mt-2 block text-sm font-bold truncate">{{ s.name || '沒有名字' }}</span>
            <span class="block text-xs pp-muted">{{ stampDate(s.date) || '沒有日期' }}</span>
            <span v-if="s.place?.name && s.place.name !== s.name" class="block text-xs pp-muted truncate"><font-awesome-icon icon="fa-solid fa-location-dot" class="mr-1" />{{ s.place.name }}</span>
          </button>
        </li>
      </ul>
    </template>
    <p class="text-xs pp-muted">印章只存在這台裝置，換手機不會跟著過去。想留著就點開存成圖片。</p>
    <StampMakerModal :isOpen="making" @close="making = false" @saved="notify.add('印章放進印章盒了', 'success')" />
    <StampDetailModal :stamp="opened" @close="openId = ''" />
  </section>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref } from 'vue'
import StampMakerModal from './StampMakerModal.vue'
import StampDetailModal from './StampDetailModal.vue'
import { loadStamps, stampBox } from '../../services/stampBox'
import { stampDate } from '../../utils/stampDraw'
import { useNotificationStore } from '../../stores/notification'

const StampMap = defineAsyncComponent(() => import('./StampMap.vue'))

const notify = useNotificationStore()
const making = ref(false)
const openId = ref('')
const placed = computed(() => stampBox.list.filter(s => s.place))
const opened = computed(() => stampBox.list.find(s => s.id === openId.value) || null)
onMounted(() => { void loadStamps() })
</script>
