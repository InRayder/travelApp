<template>
  <!-- 旅程回顧：回國後用行程、日記、記帳自動整理出來的回顧，不用另外做什麼 -->
  <div class="recap h-full overflow-y-auto" data-test="recap-view">
    <div class="max-w-[760px] mx-auto px-4 pt-1 md:pt-[max(28px,env(safe-area-inset-top))] pb-[calc(120px+env(safe-area-inset-bottom))] flex flex-col gap-4">

      <header class="flex items-center md:items-end gap-3">
        <div class="flex-1 min-w-0">
          <!-- 回顧只看目前這一趟：標明是哪趟，可以直接換到別趟或看全部（旅行護照） -->
          <div class="text-xs rc-muted flex items-center gap-2 min-w-0">
            <span class="max-md:hidden shrink-0">這趟的回顧</span>
            <button v-if="otherTrips.length" type="button" class="shrink-0 max-md:h-10 max-md:text-sm font-bold rc-accent" data-test="recap-switch-open" @click="switchOpen = true">
              換一趟<font-awesome-icon icon="fa-solid fa-chevron-down" class="ml-0.5 text-[9px]" />
            </button>
            <RouterLink to="/passport" class="shrink-0 max-md:h-10 max-md:text-sm inline-flex items-center font-bold rc-accent" data-test="recap-to-passport">全部旅行<font-awesome-icon icon="fa-solid fa-chevron-right" class="ml-0.5 text-[9px]" /></RouterLink>
          </div>
          <h1 class="max-md:hidden mt-0.5 text-2xl font-black truncate" data-test="recap-heading">{{ recap.title || '我的旅程' }}</h1>
        </div>
        <span v-if="isExample" class="shrink-0 px-2.5 h-7 rounded-full text-xs font-bold flex items-center rc-chip">範例</span>
        <span v-if="isPreview" class="shrink-0 px-2.5 h-7 rounded-full text-xs font-bold flex items-center rc-chip" data-test="recap-preview">預覽</span>
        <button v-if="!recap.empty" type="button" class="shrink-0 h-9 px-3.5 rounded-full rc-dark text-sm font-bold" data-test="recap-share-open" @click="shareOpen = true">
          <font-awesome-icon icon="fa-solid fa-share-nodes" class="mr-1" />分享
        </button>
      </header>

      <p v-if="isPreview && !recap.empty" class="text-[13px] rc-muted -mt-2" data-test="recap-preview-note">
        旅程還沒結束，這是目前的樣子；之後補的日記、記帳會自動加進來。
      </p>

      <section v-if="recap.empty" class="rounded-[18px] rc-card px-5 py-8 text-center" data-test="recap-empty">
        <font-awesome-icon icon="fa-solid fa-route" class="text-3xl rc-accent" />
        <div class="mt-3 font-bold">這趟還沒有行程</div>
        <p class="mt-1 text-sm rc-muted">排好行程、旅途中寫一分鐘日記，回國後這裡就會自動整理成回顧。</p>
        <RouterLink to="/" class="mt-4 inline-flex h-10 px-4 rounded-xl rc-dark font-bold items-center">去排行程</RouterLink>
      </section>

      <template v-else>
        <!-- 封面 -->
        <section class="relative rounded-[22px] overflow-hidden rc-dark min-h-[220px] flex flex-col justify-end" data-test="recap-cover">
          <img v-if="recap.cover" :src="recap.cover" alt="" class="absolute inset-0 w-full h-full object-cover opacity-60" />
          <div class="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent"></div>
          <div class="relative px-5 py-5">
            <div class="text-[13px] rc-gold">{{ dateRange }}・{{ recap.stats.days }} 天<template v-if="aiText?.title">・{{ recap.title }}</template></div>
            <div class="mt-1 text-[28px] leading-tight font-black" data-test="recap-cover-title">{{ aiText?.title || recap.title || '我的旅程' }}</div>
            <div v-if="travelerNames.length > 1" class="mt-2 text-[13px] text-white/80">
              <font-awesome-icon icon="fa-solid fa-user-group" class="text-[11px]" /> {{ travelerNames.join('、') }}
            </div>
          </div>
        </section>

        <!-- AI 回顧文字：小結（標題在封面、每天一句在每日卡、獎項在語錄後面） -->
        <section v-if="showAiCard" class="rounded-[18px] rc-card px-4 py-4" data-test="recap-ai">
          <template v-if="editing">
            <div class="flex items-center gap-2.5"><h2 class="text-lg font-black">修改回顧文字</h2><ScopeMark kind="all" /></div>
            <label class="mt-3 block text-[12px] rc-muted" for="rc-title">標題</label>
            <input id="rc-title" v-model="form.title" :maxlength="RECAP_LIMITS.title" class="mt-1 w-full h-10 px-3 rounded-xl border rc-line text-sm" data-test="recap-edit-title" />
            <label class="mt-3 block text-[12px] rc-muted" for="rc-summary">小結</label>
            <textarea id="rc-summary" v-model="form.summary" rows="5" :maxlength="RECAP_LIMITS.summary" class="mt-1 w-full px-3 py-2 rounded-xl border rc-line text-sm" data-test="recap-edit-summary"></textarea>
            <div class="mt-3 text-[12px] rc-muted">每天一句</div>
            <div v-for="d in recap.days" :key="d.index" class="mt-1 flex items-center gap-2">
              <span class="w-6 h-6 rounded-full text-white text-[11px] font-black flex items-center justify-center shrink-0" :style="{ background: dayColor(d.index) }">{{ d.index + 1 }}</span>
              <input v-model="form.days[d.index]" :maxlength="RECAP_LIMITS.day" :aria-label="`Day ${d.index + 1} 的一句話`" class="flex-1 min-w-0 h-9 px-3 rounded-xl border rc-line text-sm" />
            </div>
            <template v-if="form.awards.length">
              <div class="mt-3 text-[12px] rc-muted">旅伴獎項</div>
              <div v-for="(a, i) in form.awards" :key="i" class="mt-1.5 flex flex-col gap-1">
                <div class="flex items-center gap-2">
                  <span class="w-12 shrink-0 text-sm font-bold truncate">{{ a.name }}</span>
                  <input v-model="a.award" :maxlength="RECAP_LIMITS.award" :aria-label="`${a.name} 的獎項`" class="flex-1 min-w-0 h-9 px-3 rounded-xl border rc-line text-sm" />
                </div>
                <input v-model="a.reason" :maxlength="RECAP_LIMITS.reason" :aria-label="`${a.name} 得獎的原因`" class="ml-14 h-9 px-3 rounded-xl border rc-line text-sm" />
              </div>
            </template>
            <p v-if="aiError" class="mt-2 text-xs rc-bad">{{ aiError }}</p>
            <div class="mt-3 flex gap-2">
              <button type="button" class="flex-1 h-10 rounded-xl rc-track font-bold text-sm" @click="editing = false">取消</button>
              <button type="button" class="flex-1 h-10 rounded-xl rc-dark font-bold text-sm disabled:opacity-50" :disabled="saving" data-test="recap-edit-save" @click="saveEdit">{{ saving ? '儲存中…' : '儲存' }}</button>
            </div>
          </template>
          <template v-else-if="aiText">
            <h2 class="text-lg font-black">這趟的小結</h2>
            <p class="mt-2 text-[15px] leading-relaxed rc-body whitespace-pre-line" data-test="recap-ai-summary">{{ aiText.summary }}</p>
            <div class="mt-3 flex items-center gap-2 flex-wrap">
              <span class="text-[12px] rc-muted flex-1">{{ aiText.edited ? 'AI 寫的，有人改過' : 'AI 寫的' }}<template v-if="isExample">（範例）</template></span>
              <template v-if="canEdit">
                <button v-if="aiAvailable" type="button" class="h-8 px-3 rounded-lg rc-track text-xs font-bold disabled:opacity-50" :disabled="aiLoading" data-test="recap-ai-rewrite" @click="askRewrite">
                  <font-awesome-icon :icon="aiLoading ? 'fa-solid fa-spinner' : 'fa-solid fa-wand-magic-sparkles'" :spin="aiLoading" class="mr-1" />{{ aiLoading ? '重寫中…' : '重寫' }}
                </button>
                <button type="button" class="h-8 px-3 rounded-lg rc-track text-xs font-bold" data-test="recap-ai-edit" @click="startEdit">
                  <font-awesome-icon icon="fa-solid fa-pen" class="mr-1" />修改
                </button>
              </template>
            </div>
            <p v-if="aiError" class="mt-2 text-xs rc-bad">{{ aiError }}</p>
          </template>
          <template v-else>
            <h2 class="text-lg font-black">這趟的小結</h2>
            <template v-if="aiLoading">
              <p class="mt-2 text-sm rc-muted" data-test="recap-ai-loading"><font-awesome-icon icon="fa-solid fa-spinner" spin class="mr-1" />AI 正在看你們的行程和日記，寫標題、小結、每天一句和旅伴獎項…</p>
            </template>
            <template v-else>
              <p class="mt-1 text-sm rc-muted">用 1 次 AI 寫標題、小結、每天一句和旅伴獎項。只送行程、日記文字和花費摘要，不送照片；寫好後旅伴都看得到。</p>
              <button type="button" class="mt-3 h-10 px-4 rounded-xl rc-dark font-bold text-sm" data-test="recap-ai-write" @click="generate(false)">
                <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="mr-1" />AI 寫回顧文字
              </button>
            </template>
            <p v-if="aiError" class="mt-2 text-xs rc-bad">{{ aiError }}</p>
          </template>
        </section>

        <!-- 數字一覽 -->
        <section class="grid grid-cols-3 gap-2" aria-label="數字一覽" data-test="recap-stats">
          <div v-for="s in statTiles" :key="s.label" class="rounded-2xl rc-card px-3 py-3">
            <font-awesome-icon :icon="s.icon" class="text-sm rc-accent" />
            <div class="mt-1 text-[22px] leading-none font-black tabular-nums">{{ s.value }}</div>
            <div class="mt-1 text-[12px] rc-muted">{{ s.label }}</div>
          </div>
        </section>

        <RecapCollected />

        <JournalCard />

        <!-- 足跡地圖 -->
        <section v-if="hasMap" class="relative isolate rounded-[18px] overflow-hidden rc-card" data-test="recap-map">
          <div class="h-64 md:h-80"><RecapMap :days="recap.days" :spots="[...recap.favorites, ...recap.letdowns]" /></div>
          <div class="flex flex-wrap gap-x-3 gap-y-1 px-4 py-2.5 text-[12px] rc-muted">
            <span v-for="d in recap.days" :key="d.index" class="inline-flex items-center gap-1">
              <span class="w-2.5 h-2.5 rounded-full" :style="{ background: dayColor(d.index) }"></span>Day {{ d.index + 1 }}
            </span>
          </div>
        </section>

        <!-- 每日亮點 -->
        <section class="flex flex-col gap-3" data-test="recap-days">
          <h2 class="text-lg font-black">每天的亮點</h2>
          <article v-for="d in recap.days" :key="d.index" class="rounded-[18px] rc-card px-4 py-3.5" :data-test="`recap-day-${d.index}`">
            <div class="flex items-center gap-2">
              <span class="w-7 h-7 rounded-full text-white text-xs font-black flex items-center justify-center shrink-0" :style="{ background: dayColor(d.index) }">{{ d.index + 1 }}</span>
              <div class="flex-1 min-w-0 text-[13px] rc-muted truncate">{{ d.dateStr }}・{{ visitCount(d) }} 站</div>
            </div>
            <p v-if="aiText?.days[d.index]" class="mt-2 text-[15px] font-bold rc-accent" :data-test="`recap-ai-day-${d.index}`">{{ aiText.days[d.index] }}</p>
            <div v-if="d.highlight" class="mt-2 font-black text-[17px]">
              <font-awesome-icon icon="fa-solid fa-star" class="rc-accent text-sm" /> {{ d.highlight.title }}
              <div v-if="d.highlight.note" class="text-sm font-normal rc-body mt-0.5">「{{ d.highlight.note }}」</div>
            </div>
            <div v-else class="mt-2 text-[15px] font-bold truncate">{{ stopLine(d) }}</div>
            <div v-if="d.photos.length" class="mt-3 grid grid-cols-3 gap-1.5">
              <img v-for="(p, i) in d.photos.slice(0, 3)" :key="i" :src="p.url" :alt="`Day ${d.index + 1} ${p.by} 的照片`" loading="lazy"
                class="w-full aspect-square object-cover rounded-xl rc-photo" />
            </div>
            <ul v-if="d.entries.length" class="mt-3 flex flex-col gap-1.5">
              <li v-for="e in d.entries" :key="e.uid" class="text-sm flex gap-2">
                <span class="shrink-0" :aria-label="moodLabel(e.mood)">{{ moodEmoji(e.mood) }}</span>
                <span class="min-w-0"><b>{{ e.name }}</b><template v-if="e.text">：{{ e.text }}</template></span>
              </li>
            </ul>
          </article>
        </section>

        <!-- 計畫和實際：旅途中按「到了」或回來補記 -->
        <ActualCard v-if="!isPreview || isExample || hasActual" :isExample="isExample" />

        <!-- 花費 -->
        <section v-if="recap.spend.count" class="rounded-[18px] rc-card px-4 py-4" data-test="recap-spend">
          <h2 class="text-lg font-black">花了多少</h2>
          <div class="mt-2 flex items-end gap-4 flex-wrap">
            <div>
              <div class="text-[12px] rc-muted">整趟</div>
              <div class="text-[28px] leading-none font-black tabular-nums">{{ money(recap.spend.total) }}</div>
            </div>
            <div v-if="people > 1">
              <div class="text-[12px] rc-muted">每人</div>
              <div class="text-lg font-black tabular-nums">{{ money(recap.spend.perPerson) }}</div>
            </div>
            <div>
              <div class="text-[12px] rc-muted">每天</div>
              <div class="text-lg font-black tabular-nums">{{ money(recap.spend.perDay) }}</div>
            </div>
          </div>
          <div v-if="budgetDiff !== null" class="mt-2 text-[13px] font-bold" :class="budgetDiff >= 0 ? 'rc-good' : 'rc-bad'" data-test="recap-budget">
            {{ budgetDiff >= 0 ? `比預算少花 ${money(budgetDiff)}` : `超出預算 ${money(-budgetDiff)}` }}（預算 {{ money(recap.spend.budgetTotal!) }}）
          </div>
          <ul class="mt-3 flex flex-col gap-2" aria-label="各類別花費">
            <li v-for="c in recap.spend.byCategory" :key="c.id" class="text-sm">
              <div class="flex items-center gap-2">
                <font-awesome-icon :icon="c.icon" class="w-4 rc-muted text-xs" />
                <span class="flex-1">{{ c.name }}</span>
                <span class="tabular-nums font-bold">{{ money(c.amount) }}</span>
                <span class="w-10 text-right tabular-nums rc-muted text-xs">{{ c.pct }}%</span>
              </div>
              <div class="mt-1 h-1.5 rounded-full rc-track overflow-hidden"><div class="h-full rounded-full rc-bar" :style="{ width: c.pct + '%' }"></div></div>
            </li>
          </ul>
          <div v-if="cashback" class="mt-3 text-[13px] rc-muted" data-test="recap-cashback">
            你這趟刷卡回饋約 <b class="rc-body">NT${{ Math.round(cashback.reward).toLocaleString() }}</b>，扣掉海外手續費{{ cashback.net >= 0 ? '實拿' : '還多花' }}約 NT${{ Math.abs(Math.round(cashback.net)).toLocaleString() }}（只有你看得到）
          </div>
          <div v-if="recap.spend.biggest" class="mt-3 text-[13px] rc-muted">
            最貴的一筆：<b class="rc-body">{{ recap.spend.biggest.title }}</b> {{ money(recap.spend.biggest.amount) }}
          </div>
        </section>

        <!-- 愛店與雷點 -->
        <section v-if="recap.favorites.length || recap.letdowns.length" class="rounded-[18px] rc-card px-4 py-4" data-test="recap-ratings">
          <h2 class="text-lg font-black">愛店與雷點</h2>
          <ol v-if="recap.favorites.length" class="mt-2 flex flex-col gap-1.5">
            <li v-for="(s, i) in recap.favorites" :key="s.id" class="flex items-center gap-2 text-sm">
              <span class="w-5 text-center font-black rc-accent">{{ i + 1 }}</span>
              <span class="flex-1 min-w-0 truncate font-bold">{{ s.title }}</span>
              <span class="shrink-0 text-xs rc-muted truncate max-w-[45%]">👍 {{ s.upBy.join('、') }}</span>
            </li>
          </ol>
          <div v-if="recap.letdowns.length" class="mt-3 pt-3 border-t rc-line">
            <div class="text-[12px] rc-muted mb-1">踩雷</div>
            <div v-for="s in recap.letdowns" :key="s.id" class="flex items-center gap-2 text-sm py-0.5">
              <span class="flex-1 min-w-0 truncate">{{ s.title }}</span>
              <span class="shrink-0 text-xs rc-muted truncate max-w-[45%]">👎 {{ s.downBy.join('、') }}</span>
            </div>
          </div>
        </section>

        <!-- 旅伴語錄 -->
        <section v-if="recap.quotes.length" class="rounded-[18px] rc-dark px-5 py-4" data-test="recap-quotes">
          <h2 class="text-lg font-black">{{ recap.quotes.length > 1 ? '旅伴語錄' : '這趟說過的話' }}</h2>
          <figure v-for="q in recap.quotes" :key="q.uid" class="mt-3">
            <blockquote class="text-[15px] leading-relaxed">「{{ q.text }}」</blockquote>
            <figcaption class="mt-1 text-[12px] rc-gold">— {{ q.name }}・{{ shortDate(q.date) }}</figcaption>
          </figure>
        </section>

        <!-- 旅伴獎項（AI） -->
        <section v-if="aiText?.awards.length" class="rounded-[18px] rc-card px-4 py-4" data-test="recap-awards">
          <h2 class="text-lg font-black">{{ aiText.awards.length > 1 ? '旅伴獎項' : '這趟的獎項' }}</h2>
          <ul class="mt-2 flex flex-col gap-2.5">
            <li v-for="a in aiText.awards" :key="a.name" class="flex gap-3">
              <span class="w-9 h-9 rounded-full rc-track flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-trophy" class="rc-accent text-sm" /></span>
              <span class="min-w-0">
                <span class="block text-sm"><b>{{ a.name }}</b>・<b class="rc-accent">{{ a.award }}</b></span>
                <span v-if="a.reason" class="block text-[13px] rc-body">{{ a.reason }}</span>
              </span>
            </li>
          </ul>
        </section>

        <SecretRecap />
        <SoloRecap />

        <!-- 沒寫日記時的提示 -->
        <section v-if="!recap.stats.diaries" class="rounded-[18px] rc-card px-4 py-3.5 text-sm rc-body" data-test="recap-no-diary">
          <font-awesome-icon icon="fa-solid fa-pen-to-square" class="rc-accent" />
          旅途中每天在「今天」頁寫一分鐘日記（照片、一句話、每站讚雷），回顧就會多出照片、語錄和愛店排行。
        </section>

        <!-- 下次還想去 -->
        <section v-if="recap.wishlist.length" class="rounded-[18px] rc-card px-4 py-4" data-test="recap-wishlist">
          <h2 class="text-lg font-black">下次還想去</h2>
          <p class="text-[13px] rc-muted">這趟攻略裡還沒去成的地方</p>
          <ul class="mt-2 flex flex-col">
            <li v-for="w in recap.wishlist.slice(0, 8)" :key="w.key" class="flex items-center gap-3 py-2 border-b rc-line last:border-0">
              <img v-if="w.thumb" :src="w.thumb" alt="" class="w-11 h-11 rounded-lg object-cover shrink-0" loading="lazy" />
              <span v-else class="w-11 h-11 rounded-lg rc-track flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-location-dot" class="rc-muted" /></span>
              <span class="flex-1 min-w-0">
                <span class="block font-bold truncate">{{ w.title }}</span>
                <span class="block text-xs rc-muted truncate">{{ w.desc }}</span>
              </span>
              <span v-if="w.must" class="shrink-0 text-xs font-bold rc-bad">一定要 {{ w.must }}</span>
              <span v-else-if="w.love" class="shrink-0 text-xs font-bold rc-accent">想去 {{ w.love }}</span>
            </li>
          </ul>
          <RouterLink to="/guides" class="mt-2 inline-flex items-center gap-1 text-sm font-bold rc-accent">看全部攻略<font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[10px]" /></RouterLink>
        </section>
      </template>

      <button v-if="!isPreview && !recap.empty && canArchive(list.activeTrip)" type="button" class="h-11 text-sm rc-muted flex items-center justify-center gap-2" data-test="recap-archive" @click="openArchive(list.activeTripId)">
        <font-awesome-icon icon="fa-solid fa-box-archive" class="text-xs" />{{ store.isArchived ? '已封存・解除封存' : '都整理好了，封存這趟' }}
      </button>
    </div>

    <!-- 換一趟：列出這台裝置上已經結束的其他行程 -->
    <div v-if="switchOpen" class="fixed inset-0 z-[80] flex items-end sm:items-center justify-center" data-test="recap-switch">
      <div class="absolute inset-0 bg-black/40" @click="switchOpen = false"></div>
      <div class="relative w-full sm:max-w-md max-h-[80dvh] overflow-y-auto rc-card rounded-t-3xl sm:rounded-3xl px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div class="flex items-center mb-2">
          <h3 class="flex-1 font-black">看哪一趟的回顧</h3>
          <button type="button" class="w-9 h-9 rounded-full rc-muted" aria-label="關閉" @click="switchOpen = false"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </div>
        <button v-for="t in otherTrips" :key="t.id" type="button" class="w-full py-3 flex items-center gap-3 text-left border-t rc-line" :data-test="`recap-switch-${t.id}`" @click="switchTo(t.id)">
          <span class="w-10 h-10 shrink-0 rounded-xl rc-track flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-images" class="rc-accent" /></span>
          <span class="flex-1 min-w-0">
            <span class="block font-bold truncate">{{ t.title }}</span>
            <span class="block text-xs rc-muted">{{ t.date }}</span>
          </span>
          <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs rc-muted" />
        </button>
        <RouterLink to="/passport" class="mt-2 h-11 rounded-xl rc-track font-bold flex items-center justify-center gap-2" @click="switchOpen = false">
          <font-awesome-icon icon="fa-solid fa-passport" />看全部旅行（旅行護照）
        </RouterLink>
      </div>
    </div>

    <RecapShareModal :isOpen="shareOpen" :recap="recap" :text="aiText" :tripTitle="recap.title || '我的旅程'" :travelers="travelerNames"
      :dateRange="dateRange" :money="money" :myUid="diary.myId" :tripId="list.activeTripId" :city="store.settings.destination?.city || ''"
      :aiConfig="store.settings.aiSettings || null" @close="shareOpen = false" />
    <ConfirmModal :isOpen="dialog.isOpen.value" :title="dialog.title.value" :message="dialog.message.value" :showCancel="dialog.showCancel.value"
      @close="dialog.close" @confirm="dialog.confirm" />
  </div>
</template>

<script setup lang="ts">
import ScopeMark from '../components/scope/ScopeMark.vue'
import { canArchive, openArchive } from '../services/archive'
import ActualCard from '../components/actual/ActualCard.vue'
import { actual } from '../services/actual'
import { recorded } from '../utils/actual'
import RecapCollected from '../components/recap/RecapCollected.vue'
import JournalCard from '../components/journal/JournalCard.vue'
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { withWait } from '../composables/useWait'
import { RouterLink } from 'vue-router'
import { useTripStore } from '../stores/trip'
import { useTripListStore, getTripStorageKey } from '../stores/tripList'
import { diary, MOODS } from '../services/diary'
import { type RecapDay } from '../utils/recap'
import { useActiveRecap } from '../composables/useActiveRecap'
import { tripPhase } from '../utils/today'
import { cashbackByCard, sumCashback } from '../utils/cards'
import { myCards } from '../services/myCards'
import RecapMap from '../components/recap/RecapMap.vue'
import { dayColor } from '../components/recap/recapColors'
import ConfirmModal from '../components/ConfirmModal.vue'
import SecretRecap from '../components/secret/SecretRecap.vue'
import SoloRecap from '../components/secret/solo/SoloRecap.vue'
import RecapShareModal from '../components/recap/RecapShareModal.vue'
import { useConfirmModal } from '../composables/useConfirmModal'
import { useAiAvailable } from '../composables/useAiAvailable'
import { useAuthStore } from '../stores/auth'
import { recapText, watchRecapText, saveRecapText } from '../services/recapText'
import { writeRecapText, RECAP_LIMITS, type RecapAward } from '../services/recapAi'
import { toAiError } from '../services/geminiClient'

const store = useTripStore()
const list = useTripListStore()

const people = computed(() => Math.max(1, store.travelers.length))
const travelerNames = computed(() => store.travelers.map(id => store.travelerNames[id] || id))

const recap = useActiveRecap()

const isExample = computed(() => list.isPristineExample(list.activeTripId))

// 換一趟：這台裝置上已經結束、不是現在這趟的行程（讀存著的出發日與天數）
const switchOpen = ref(false)
const otherTrips = computed(() => {
  const now = new Date()
  return list.trips.flatMap(t => {
    if (t.id === list.activeTripId) return []
    try {
      const raw = JSON.parse(localStorage.getItem(getTripStorageKey(t.id)) || 'null')
      const start = String(raw?.startDate || '')
      const n = Array.isArray(raw?.days) ? raw.days.length : 0
      if (!raw || tripPhase(start, n, now).phase !== 'after') return []
      return [{ id: t.id, title: t.title || raw.title || '我的行程', start, date: `${start.replace(/-/g, '/')}・${n} 天` }]
    } catch { return [] }
  }).sort((a, b) => b.start.localeCompare(a.start))
})
function switchTo(id: string) {
  switchOpen.value = false
  list.setActiveTrip(id)
  store.loadData(id)
  document.querySelector('.recap')?.scrollTo({ top: 0 })
}
const hasActual = computed(() => actual.tripId === store.id && Object.values(actual.stops).some(recorded))
const isPreview = computed(() => tripPhase(store.startDate, store.days.length, new Date()).phase !== 'after')

const shortDate = (iso: string) => iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : ''
const dateRange = computed(() => {
  const { startDate, endDate } = recap.value
  if (!startDate) return ''
  return startDate === endDate ? `${startDate.slice(0, 4)}/${shortDate(startDate)}` : `${startDate.slice(0, 4)}/${shortDate(startDate)}–${shortDate(endDate)}`
})

const statTiles = computed(() => {
  const s = recap.value.stats
  return [
    { icon: 'fa-solid fa-calendar-days', value: s.days, label: '天' },
    { icon: 'fa-solid fa-location-dot', value: s.stops, label: '個地方' },
    { icon: 'fa-solid fa-route', value: s.km.toLocaleString(), label: '公里（直線）' },
    { icon: 'fa-solid fa-train', value: s.transportTypes.length, label: '種交通方式' },
    { icon: 'fa-solid fa-pen-to-square', value: s.diaries, label: '篇日記' },
    { icon: 'fa-solid fa-image', value: s.photos, label: '張照片' },
  ]
})

const hasMap = computed(() => recap.value.days.some(d => d.stops.some(s => s.lat != null)))
const VISIT = new Set(['fun', 'food', 'shop'])
const visitCount = (d: RecapDay) => d.stops.filter(s => VISIT.has(s.category)).length
const stopLine = (d: RecapDay) => d.stops.filter(s => VISIT.has(s.category)).slice(0, 3).map(s => s.title).join('・') || '自由活動'

const moodEmoji = (id: string) => MOODS.find(m => m.id === id)?.emoji || '📝'
const moodLabel = (id: string) => MOODS.find(m => m.id === id)?.label || '日記'

const base = computed(() => store.settings.currency || 'JPY')
const money = (n: number) => `${store.currencies[base.value]?.symbol || ''}${Math.round(n).toLocaleString()}`
/** 自己刷卡的回饋：只在這個畫面算，不進分享圖卡和 AI 文字 */
const cashback = computed(() => sumCashback(cashbackByCard(store.expenses, myCards.cards, store.currencies)))
const budgetDiff = computed(() => recap.value.spend.budgetTotal ? recap.value.spend.budgetTotal - recap.value.spend.total : null)

const shareOpen = ref(false)

// ── AI 回顧文字 ──
const auth = useAuthStore()
const aiAvailable = useAiAvailable()
const dialog = useConfirmModal()
// 封存後回顧文字還是可以改，所以只看角色
const canEdit = computed(() => store.hasEditRole)
const aiText = computed(() => recapText.loaded && recapText.tripId === list.activeTripId ? recapText.data : null)
const aiLoading = ref(false)
const aiError = ref('')
const editing = ref(false)
const saving = ref(false)
const form = reactive({ title: '', summary: '', days: [] as string[], awards: [] as RecapAward[] })
let aiCtl: AbortController | null = null
/** 這次打開已經自動寫過的行程（失敗也不再自動重試，改成按鈕） */
const autoTried = new Set<string>()

const showAiCard = computed(() => !!aiText.value || editing.value || (aiAvailable.value && recapText.loaded))

let stop: (() => void) | null = null
watch(
  () => [list.activeTripId, !!list.activeTrip?.cloud && !!auth.user?.uid] as const,
  ([tripId, cloud]) => {
    stop?.()
    aiCtl?.abort()
    editing.value = false
    aiError.value = ''
    stop = watchRecapText(tripId, cloud)
  },
  { immediate: true },
)
onBeforeUnmount(() => { stop?.(); aiCtl?.abort() })

const aiInput = () => ({
  recap: recap.value,
  travelers: travelerNames.value,
  place: store.settings.destination?.city || '',
  money,
})

async function generate(overwrite: boolean) {
  if (aiLoading.value) return
  aiCtl?.abort()
  aiCtl = new AbortController()
  const tripId = list.activeTripId
  aiLoading.value = true
  aiError.value = ''
  try {
    const text = await writeRecapText(aiInput(), { config: store.settings.aiSettings || null, signal: aiCtl.signal })
    if (list.activeTripId !== tripId) return
    await saveRecapText({ ...text, edited: false }, { onlyIfMissing: !overwrite })
  } catch (e) {
    const err = toAiError(e)
    if (err.kind !== 'aborted') aiError.value = err.message
  } finally {
    aiLoading.value = false
  }
}

function askRewrite() {
  dialog.open('重寫回顧文字', `用 1 次 AI 重寫標題、小結、每天一句和旅伴獎項，${aiText.value?.edited ? '會蓋掉有人改過的文字，' : ''}旅伴看到的也會一起換掉。`, () => generate(true))
}

// 第一位打開回顧的人：旅程結束、有 AI、還沒有文字就自動寫一次（範例和預覽不自動寫）
watch(
  () => [recapText.loaded, !!recapText.data, aiAvailable.value, isPreview.value, isExample.value, recap.value.empty, list.activeTripId] as const,
  ([loaded, has, ai, preview, example, empty, tripId]) => {
    if (!loaded || has || !ai || preview || example || empty || autoTried.has(tripId) || recapText.tripId !== tripId) return
    autoTried.add(tripId)
    generate(false)
  },
  { immediate: true },
)

function startEdit() {
  const t = aiText.value
  if (!t) return
  form.title = t.title
  form.summary = t.summary
  form.days = recap.value.days.map((_, i) => t.days[i] || '')
  form.awards = t.awards.map(a => ({ ...a }))
  aiError.value = ''
  editing.value = true
}

async function saveEdit() {
  saving.value = true
  aiError.value = ''
  try {
    await withWait('正在儲存回顧', () => saveRecapText({ title: form.title, summary: form.summary, days: [...form.days], awards: form.awards.map(a => ({ ...a })), edited: true }))
    editing.value = false
  } catch (e) {
    console.warn(e)
    aiError.value = '沒存成功，可能是沒有編輯權限或網路不穩，稍後再試'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
/* 回顧頁的顏色集中在這裡（之後做深色模式只要換這組） */
.recap {
  --rc-bg: #FDFCF6;
  --rc-text: #33312D;
  --rc-body: #55504A;
  --rc-muted: #6E695F;
  --rc-card: #FFFFFF;
  --rc-line: #EDE6D3;
  --rc-track: #F1EDE2;
  --rc-dark: #2E2C29;
  --rc-accent: #C99A12;
  --rc-gold: #F3D06B;
  --rc-good: #3E7A35;
  --rc-bad: #B5473A;
  background: var(--rc-bg);
  color: var(--rc-text);
}
.rc-card { background: var(--rc-card); border: 1px solid var(--rc-line); }
.rc-dark { background: var(--rc-dark); color: #fff; }
.rc-muted { color: var(--rc-muted); }
.rc-body { color: var(--rc-body); }
.rc-accent { color: var(--rc-accent); }
.rc-gold { color: var(--rc-gold); }
.rc-good { color: var(--rc-good); }
.rc-bad { color: var(--rc-bad); }
.rc-line { border-color: var(--rc-line); }
.rc-track { background: var(--rc-track); }
.rc-bar { background: linear-gradient(90deg, #E6B422, #F3A33A); }
.rc-chip { background: var(--rc-track); color: var(--rc-body); }
.rc-photo { background: var(--rc-track); }
</style>
