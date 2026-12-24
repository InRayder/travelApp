<template>
  <!-- 這趟第一次拿到的貼紙 -->
  <section v-if="ofTrip.length" class="rounded-[18px] rc-card py-4" data-test="recap-collected">
    <div class="px-4 flex items-baseline gap-2">
      <h2 class="flex-1 text-lg font-black">這趟新收集 <span class="text-sm font-normal rc-muted">{{ ofTrip.length }} 張</span></h2>
      <RouterLink v-if="!isExample" to="/passport?tab=collect" class="text-sm font-bold rc-accent">看圖鑑<font-awesome-icon icon="fa-solid fa-chevron-right" class="ml-0.5 text-[9px]" /></RouterLink>
    </div>
    <ScrollRow wrap-class="mt-3">
      <ul class="flex gap-2 px-4">
        <li v-for="s in ofTrip" :key="s.key" class="shrink-0 w-24 text-center"><StickerArt :info="s" /><span class="block mt-1 text-xs rc-muted">{{ stickerLabel(s.id, s.name) }}</span></li>
      </ul>
    </ScrollRow>
  </section>
</template>

<script setup lang="ts">
import { useTripStickers } from '../../composables/useTripStickers'
import { stickerLabel } from '../../utils/collection'
import StickerArt from '../collect/StickerArt.vue'
import ScrollRow from '../ScrollRow.vue'

const { ofTrip, isExample } = useTripStickers()
</script>
