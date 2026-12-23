<template>
  <!-- 我的信用卡：設定與體檢的「省錢」共用。依這趟實拿回饋排序 -->
  <div class="flex flex-col gap-2" data-test="my-cards">
    <template v-for="(c, i) in ranked" :key="c.id">
      <CardForm v-if="editing === c.id" :initial="c" @save="save" @cancel="editing = null" />
      <article v-else class="rounded-2xl bg-white border px-4 py-3" :class="isMain(c, i) ? 'border-[#8FA177]' : 'border-[#EDE6D3]'" data-test="card-row">
        <div class="flex items-start gap-3">
          <div class="flex-1 min-w-0">
            <div class="font-bold leading-snug"><span v-if="isMain(c, i)" class="mr-1.5 px-2 py-0.5 rounded-full bg-[#4F6234] text-white text-xs align-middle" data-test="card-main">主刷</span>{{ c.name }}</div>
            <div class="text-xs text-[#6E695F] mt-0.5 tabular-nums">回饋 {{ c.rate }}% − 手續費 {{ c.fee }}%</div>
          </div>
          <div class="text-right shrink-0">
            <div class="text-xs text-[#6E695F]">海外實拿</div>
            <div class="font-black tabular-nums" :class="netRate(c) > 0 ? 'text-[#4F6234]' : 'text-[#B4533A]'" data-test="card-net">{{ netRate(c) }}%</div>
          </div>
        </div>
        <p v-if="c.bonusRate" class="mt-1 text-xs text-[#55504A]">加碼通路實拿 {{ netRate(c, true) }}%<template v-if="c.note">：{{ c.note }}</template></p>
        <p v-else-if="c.note" class="mt-1 text-xs text-[#55504A]">{{ c.note }}</p>
        <p v-if="c.cap && capRate(c)" class="mt-1 text-xs text-[#6E695F] tabular-nums">{{ c.bonusRate ? '加碼' : '回饋' }}每期最多 NT${{ c.cap.toLocaleString() }}，{{ c.bonusRate ? '加碼通路' : '' }}刷到約 NT${{ Math.round(c.cap / capRate(c) * 100).toLocaleString() }} 就滿了</p>
        <p v-if="used[c.id]" class="mt-1 text-xs tabular-nums" :class="used[c.id].capped ? 'text-[#B4533A] font-bold' : 'text-[#6E695F]'" data-test="card-used">這趟刷了約 NT${{ twd(used[c.id].spend) }}，回饋約 NT${{ twd(used[c.id].reward) }}{{ used[c.id].capped ? `，${c.bonusRate ? '加碼' : ''}已經到上限，換一張刷` : '' }}</p>
        <p v-if="isExpired(c, tripEnd)" class="mt-1 text-xs text-[#B4533A]" data-test="card-expired">活動到 {{ c.until }}，這趟結束前就沒了，再查一次</p>
        <p v-if="c.checkedAt" class="mt-1 text-xs" :class="isStale(c) ? 'text-[#B4533A]' : 'text-[#6E695F]'" data-test="card-checked">{{ c.checkedAt }} 核對的{{ isStale(c) ? '，超過 30 天了，出發前再看一次官網' : '' }}</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <PassSiteLink :pass="{ name: `${c.name} 信用卡`, source: c.source }" />
          <button type="button" class="h-8 px-3 rounded-full bg-[#F4F0E4] text-xs font-bold" data-test="card-edit" @click="editing = c.id">修改</button>
          <button type="button" class="h-8 px-3 rounded-full bg-[#F4F0E4] text-xs font-bold" :aria-label="confirming === c.id ? `確定刪除 ${c.name}` : `刪除 ${c.name}`" :class="confirming === c.id ? 'text-red-600' : ''" data-test="card-remove" @click="remove(c.id)">{{ confirming === c.id ? '再按一次刪除' : '刪除' }}</button>
        </div>
      </article>
    </template>
    <CardForm v-if="editing === ''" @save="save" @cancel="editing = null" />
    <button v-else-if="myCards.cards.length < MAX_CARDS" type="button" class="h-11 rounded-xl bg-white border border-[#EDE6D3] text-sm font-bold" data-test="card-add" @click="editing = ''">{{ myCards.cards.length ? '再加一張卡' : '加我的信用卡' }}</button>
    <p v-if="error" class="text-xs text-red-600" data-test="card-error">{{ error }}</p>
    <p class="text-xs text-[#6E695F]">刷卡時選當地幣別，不要選台幣，不然會多一筆轉換手續費。</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import CardForm from './CardForm.vue'
import PassSiteLink from '../savings/PassSiteLink.vue'
import { useTripStore } from '../../stores/trip'
import { myCards, saveCards } from '../../services/myCards'
import { MAX_CARDS, capRate, cashbackByCard, isExpired, netRate, rankCards, type MyCard } from '../../utils/cards'
import { STALE_DAYS, checkedDaysAgo } from '../../utils/passCalc'
import { dayIsoDate } from '../../utils/today'

const store = useTripStore()
/** 正在改哪一張；空字串是新增 */
const editing = ref<string | null>(null)
const confirming = ref('')
const error = ref('')

const tripEnd = computed(() => (store.startDate && store.days.length ? dayIsoDate(store.startDate, store.days.length - 1) : ''))
const ranked = computed(() => rankCards(myCards.cards, tripEnd.value))
const used = computed(() => cashbackByCard(store.expenses, myCards.cards, store.currencies))
const isMain = (c: MyCard, i: number) => i === 0 && ranked.value.length > 1 && netRate(c) > 0 && !isExpired(c, tripEnd.value)
const isStale = (c: MyCard) => (checkedDaysAgo(c.checkedAt) ?? 0) > STALE_DAYS
const twd = (n: number) => Math.round(n).toLocaleString()

async function put(list: MyCard[]) {
  error.value = ''
  try {
    await saveCards(list)
  } catch (e) {
    console.warn('[myCards] 儲存失敗', e)
    error.value = '先存在這台裝置了，還沒同步到你的帳號。下次打開 App 會再試一次。'
  }
}
function save(card: MyCard) {
  const list = myCards.cards.some(c => c.id === card.id) ? myCards.cards.map(c => (c.id === card.id ? card : c)) : [...myCards.cards, card]
  editing.value = null
  return put(list)
}
function remove(id: string) {
  if (confirming.value !== id) {
    confirming.value = id
    return
  }
  confirming.value = ''
  return put(myCards.cards.filter(c => c.id !== id))
}
</script>
