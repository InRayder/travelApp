<template>
  <!-- 一張票券的欄位：設定的「交通票券」與體檢的「省錢」共用 -->
  <form class="rounded-2xl bg-white border border-[#EDE6D3] p-4 flex flex-col gap-3" data-test="pass-form" @submit.prevent="save">
    <label class="flex flex-col gap-1 text-xs text-[#6E695F]">票券名稱
      <input v-model="f.name" maxlength="60" class="pf" placeholder="例如 JR 北九州周遊券 3 日" data-test="pass-name" />
    </label>
    <div class="flex gap-2">
      <label class="flex-1 min-w-0 flex flex-col gap-1 text-xs text-[#6E695F]">每人票價
        <input v-model="f.price" type="number" inputmode="decimal" min="0" step="any" class="pf tabular-nums" placeholder="選填" data-test="pass-price" />
      </label>
      <label class="w-24 flex flex-col gap-1 text-xs text-[#6E695F]">幣別
        <select v-model="f.currency" class="pf" data-test="pass-currency">
          <option v-for="c in currencyIds" :key="c" :value="c">{{ c }}</option>
        </select>
      </label>
      <label class="w-20 flex flex-col gap-1 text-xs text-[#6E695F]">可用天數
        <input v-model="f.days" type="number" inputmode="numeric" min="1" max="60" class="pf tabular-nums" data-test="pass-days" />
      </label>
    </div>
    <label class="flex items-center gap-2 text-sm">
      <input v-model="f.flexible" type="checkbox" class="w-4 h-4 accent-[#E6B422]" data-test="pass-flexible" />任選幾天用，不用連續
    </label>
    <label class="flex flex-col gap-1 text-xs text-[#6E695F]">能搭的業者、路線
      <input v-model="f.covers" maxlength="160" class="pf" placeholder="例如 JR九州（新幹線博多－小倉不能搭）" data-test="pass-covers" />
    </label>
    <label class="flex flex-col gap-1 text-xs text-[#6E695F]">購買條件、劃位（選填）
      <input v-model="f.conditions" maxlength="160" class="pf" placeholder="例如 要出示護照、指定席限劃 6 次" />
    </label>
    <label class="flex flex-col gap-1 text-xs text-[#6E695F]">官網（核對時把網址貼過來，之後好找）
      <span class="flex gap-2">
        <input v-model="f.source" type="url" maxlength="500" class="pf flex-1 min-w-0" placeholder="https://" data-test="pass-source" />
        <a v-if="link" :href="link" target="_blank" rel="noopener noreferrer" class="h-10 px-3 rounded-xl bg-[#F4F0E4] text-xs font-bold text-[#33312D] flex items-center shrink-0" data-test="pass-source-open">打開核對</a>
        <a v-else-if="f.name.trim()" :href="site.url" target="_blank" rel="noopener noreferrer" class="h-10 px-3 rounded-xl bg-[#F4F0E4] text-xs font-bold text-[#33312D] flex items-center shrink-0" data-test="pass-source-find">找官網</a>
      </span>
    </label>
    <button type="button" class="h-10 rounded-xl border border-dashed border-[#D8D2C2] text-sm text-[#6E695F] truncate px-3" @click="pickImage">
      <font-awesome-icon icon="fa-solid fa-image" class="mr-1" />{{ f.imageUrl ? '換一張票券照片' : '加票券照片（選填）' }}
    </button>
    <div class="flex gap-2">
      <button type="button" class="flex-1 h-11 rounded-xl bg-[#F4F0E4] text-sm font-bold" data-test="pass-cancel" @click="emit('cancel')">取消</button>
      <button type="submit" class="flex-[2] h-11 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-40" :disabled="!f.name.trim()" data-test="pass-save">{{ saveLabel || '存起來' }}</button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed, reactive } from 'vue'
import type { TransportPass } from '../../stores/types'
import { useTripStore } from '../../stores/trip'
import { safeUrl } from '../../utils/lastTrain'
import { passSite } from '../../utils/passCalc'
import { shrinkImageDataUrl } from '../../utils/imageResize'
import { localIsoDate } from '../../utils/today'

const props = defineProps<{ initial?: Partial<TransportPass>; saveLabel?: string }>()
const emit = defineEmits<{ save: [pass: Omit<TransportPass, 'id'>]; cancel: [] }>()

const store = useTripStore()
const base = store.currencies[store.settings.currency] ? store.settings.currency : 'JPY'
const i = props.initial || {}
const f = reactive({
  name: i.name || '', price: i.price || ('' as number | ''), currency: i.currency || base, days: i.days || 1, flexible: !!i.flexible,
  covers: i.covers || '', conditions: i.conditions || '', source: i.source || '', imageUrl: i.imageUrl || '',
})
const currencyIds = computed(() => [...new Set([f.currency, base, ...Object.keys(store.currencies)])])
const link = computed(() => safeUrl(f.source))
const site = computed(() => passSite({ name: f.name.trim() }))

function save() {
  const price = Math.max(0, Number(f.price) || 0)
  emit('save', {
    name: f.name.trim(),
    imageUrl: f.imageUrl,
    price: price || undefined,
    currency: price ? f.currency : undefined,
    days: Math.min(60, Math.max(1, Math.round(Number(f.days) || 1))),
    flexible: f.flexible || undefined,
    covers: f.covers.trim() || undefined,
    conditions: f.conditions.trim() || undefined,
    source: link.value || undefined,
    // 存檔＝剛看過這些欄位，30 天後提醒再對一次
    checkedAt: price ? localIsoDate(new Date()) : undefined,
  })
}

function pickImage() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.onchange = () => {
    const file = input.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async () => {
      const raw = reader.result as string
      // 縮小照片：避免塞爆本機空間，也讓票券能同步到雲端
      f.imageUrl = await shrinkImageDataUrl(raw).catch(() => raw)
    }
    reader.readAsDataURL(file)
  }
  input.click()
}
</script>

<style scoped>
.pf { height: 2.5rem; width: 100%; padding: 0 0.75rem; border-radius: 0.75rem; border: 1px solid #E8E1CF; background: #fff; font-size: 0.875rem; color: #33312D; }
</style>
