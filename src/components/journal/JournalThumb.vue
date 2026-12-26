<template>
  <img v-if="item.t === 'photo' || item.t === 'stamp'" :src="fileUrl(item.file)" alt="" class="w-full h-full" :class="item.t === 'photo' ? 'object-cover' : 'object-contain'" />
  <b v-else-if="item.t === 'text'" class="block text-center text-2xl leading-10" :style="{ fontFamily: fontOf(item.font).css, color: item.color === '#FFFFFF' ? '#8a8375' : item.color }">{{ [...(item.text || '字')][0] }}</b>
  <!-- eslint-disable-next-line vue/no-v-html -- 都是 App 自己畫的圖，文字有跳脫 -->
  <span v-else-if="svg" class="jn-thumb" v-html="svg"></span>
  <span v-else-if="item.t === 'tape'" class="block h-4 mt-3" :class="`jn-tape${item.art}`"></span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { fontOf, type JournalItem } from '../../utils/journal'
import { shapesToSvg, ticketShapes, TICKET_H, TICKET_W } from '../../utils/journalDraw'
import { stickerSvg } from '../collect/stickerArt'
import { lookOf } from '../../utils/wardrobe'
import { dollSvg } from '../mascot/doll'
import { iconSvg, mapThumb } from './itemDom'
import { escapeHtml } from '../../utils/escapeHtml'

const props = defineProps<{ item: JournalItem; fileUrl: (id: string) => string }>()
const svg = computed(() => {
  const i = props.item
  if (i.t === 'map') return mapThumb(i.pts)
  if (i.t === 'icon') return iconSvg(i.art, 4)
  if (i.t === 'badge') return stickerSvg({ id: i.art, name: i.name, date: i.date, lv: i.lv })
  if (i.t === 'ap') return dollSvg(lookOf(i))
  if (i.t === 'ticket') return shapesToSvg(ticketShapes(i.ticket), TICKET_W, TICKET_H, '')
  if (i.t === 'ink') return `<svg viewBox="${-i.bw / 2} ${-i.bh / 2} ${Number(i.bw)} ${Number(i.bh)}"><path d="${escapeHtml(i.d)}" fill="none" stroke="${escapeHtml(i.color)}" stroke-width="${Math.max(i.size, i.bw / 16)}" stroke-linecap="round"/></svg>`
  return ''
})
</script>
