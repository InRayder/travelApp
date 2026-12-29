<template>
  <!-- 誰看得到：每種資料給誰看、存在哪裡 -->
  <div class="space-y-6" data-test="who-tab">
    <p v-if="!trips.activeTrip?.cloud" class="rounded-2xl bg-[#F3E7CA] p-4 text-sm leading-relaxed text-jp-dark" data-test="who-local">{{ scopeVisible ? `這是範例行程，${companionText}是示範的旅伴，其實只有你看得到。` : '這趟只在這台裝置，現在只有你看得到。' }}上傳到雲端、旅伴加入之後，才會像下面這樣分。</p>
    <section v-for="g in GROUPS" :key="g.name" class="space-y-2">
      <div>
        <ScopeChip :kind="g.kind" />
        <h4 class="mt-1.5 font-black text-jp-dark leading-tight">{{ g.name }}</h4><p class="text-[13px] text-[#6E695F]">{{ g.note }}</p>
      </div>
      <ul class="rounded-2xl bg-white border border-[#EEE7D6] overflow-hidden">
        <li v-for="[name, hint] in g.items" :key="name" class="px-4 py-2.5 border-b border-[#F1EBDD] last:border-b-0">
          <span class="block text-sm font-bold text-jp-dark">{{ name }}</span><span v-if="hint" class="block text-[13px] leading-relaxed text-[#6E695F]">{{ hint }}</span>
        </li>
      </ul>
    </section>
    <section class="rounded-2xl bg-[#F3E7CA] p-4 text-sm leading-relaxed text-jp-dark" data-test="who-conflict">
      <h4 class="font-black mb-1">兩個人同時改</h4>
      會合在一起，兩個人的修改都留下，同一天、同一站也可以。只有同一格都改了（例如都改「牡蠣小屋」的時間）才留後送出的，並告訴你旅伴填什麼。帳的金額都改了，會讓你選。沒網路時改的先留在這台，連上網路再打開這趟，就會合起來送出。大家的 App 都要是新版才有用。
    </section>
  </div>
</template>

<script setup lang="ts">
import { companionText, scopeVisible } from '../../composables/useScope'
import type { Scope } from '../../composables/useScope'
import ScopeChip from '../scope/ScopeChip.vue'
import { useTripListStore } from '../../stores/tripList'

const trips = useTripListStore()
const GROUPS: { name: string; note: string; kind: Scope; items: [string, string][] }[] = [
  { name: '旅伴都看得到，一起改', note: '有權限的人都能改，改了大家都會變', kind: 'all', items: [
    ['每天行程、備案', '包含備註、訂位確認碼'], ['「大家的」清單', '共同準備、共用物品，你勾了旅伴那邊也會勾起來'], ['攻略', '包含筆記和「必做」的打勾'], ['記帳、預算、匯率', ''], ['周遊券、旅程回顧的文字', ''],
  ] },
  { name: '旅伴都看得到，各寫各的', note: '只有你能改自己的', kind: 'seen', items: [
    ['一分鐘日記和照片', ''], ['想去的投票、留言', ''], ['自己的收款帳號', '結算時轉帳給你用'],
  ] },
  { name: '只有你，跟著帳號', note: '登入後換手機也在', kind: 'me', items: [
    ['「我的」清單', '行前準備、行李、購物清單'], ['「到了」紀錄、退稅進度', ''], ['信用卡', ''], ['旅行手札、印章', ''], ['護照、圖鑑、衣櫃', ''], ['會話裡自己加的句子、收藏', ''], ['我的頁面、選單與捷徑', '頁面可以自己選要不要分享'],
  ] },
  { name: '只有你，只在這台裝置', note: '換手機或清除瀏覽器資料就沒有了', kind: 'me', items: [
    ['票券截圖', ''], ['停車、寄物的位置', ''], ['飲食卡、口袋書的排法', ''], ['祕密行動的筆記', ''], ['顯示與語音、AI 金鑰', ''],
  ] },
]
</script>
