<template>
  <!-- 「今天」：旅途中打開就知道下一步（下一站、幾點出門、怎麼去、今晚住哪、今天花多少） -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" data-test="today-view">
    <div class="max-w-[720px] mx-auto px-4 pt-5 pb-[calc(120px+env(safe-area-inset-bottom))] flex flex-col gap-4">

      <!-- 標題 -->
      <header class="flex items-end gap-3">
        <div class="flex-1 min-w-0">
          <div class="text-xs text-[#6E695F] truncate">{{ store.title || '我的旅程' }}<template v-if="placeName">・{{ placeName }}</template></div>
          <h1 class="mt-0.5 text-2xl font-black" data-test="today-title">{{ heading }}</h1>
        </div>
        <div v-if="weather" class="shrink-0 flex items-center gap-2 px-3 h-10 rounded-full bg-white border border-[#EDE6D3]" data-test="today-weather">
          <font-awesome-icon :icon="weather.icon" class="text-[#E6B422]" />
          <span class="text-sm font-bold tabular-nums">{{ weather.min }}°–{{ weather.max }}°</span>
          <span v-if="weather.rain !== null" class="text-xs text-[#6E695F]"><font-awesome-icon icon="fa-solid fa-droplet" class="text-[10px] text-sky-500" /> {{ weather.rain }}%</span>
        </div>
      </header>

      <!-- 還沒出發／已經回國：倒數或回顧，並可預覽旅途中的樣子 -->
      <!-- 出發前：阿琵收行李，下面的事勾一件，箱子就關起來一點 -->
      <section v-if="!activeDay && phase.phase === 'before'" class="rounded-[18px] overflow-hidden bg-[#F6D48A] text-[#3D2E06]" data-test="today-phase">
        <div class="px-5 pt-4">
          <div class="text-[13px]">再 <b class="text-[17px] font-black tabular-nums">{{ phase.daysUntil }}</b> 天出發・{{ startLabel }}・共 {{ store.days.length }} 天</div>
          <div class="text-[22px] leading-snug font-black" data-test="today-packing" aria-live="polite">{{ packingLine }}</div>
        </div>
        <SuitcaseScene :left="packing.left" :total="packing.total" class="h-[232px] sm:h-[290px]" />
      </section>
      <section v-else-if="!activeDay" class="rounded-[18px] bg-[#2E2C29] text-white px-5 py-5" data-test="today-phase">
        <template v-if="phase.phase === 'after'">
          <div class="text-[13px] text-[#E8D9A8]">旅程結束了</div>
          <div class="text-[28px] leading-tight font-black">回國第 {{ phase.daysSince }} 天</div>
          <div class="text-[13px] text-[#D7D2C6]">整趟花費 {{ money(tripSpend) }}</div>
          <div v-if="highlights.length" class="mt-3 flex flex-col gap-1" data-test="today-highlights">
            <div class="text-xs text-[#E8D9A8]">每天的亮點</div>
            <div v-for="h in highlights" :key="h.day" class="text-[13px] truncate"><span class="text-[#BDB8AD]">Day {{ h.day }}</span>　<font-awesome-icon icon="fa-solid fa-star" class="text-[#E6B422] text-[11px]" /> {{ h.title }}<span v-if="h.note" class="text-[#BDB8AD]">・{{ h.note }}</span></div>
          </div>
          <RouterLink to="/recap" class="mt-4 h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold flex items-center justify-center gap-2" data-test="today-recap">
            <font-awesome-icon icon="fa-solid fa-images" />{{ store.title || '這趟' }}的回顧做好了，來看看
          </RouterLink>
        </template>
        <template v-else>
          <div class="text-[28px] leading-tight font-black">還沒有行程日期</div>
          <div class="text-[13px] text-[#D7D2C6]">到「設定 → 行程資訊」填出發日期，旅途中這裡會顯示每天的下一站。</div>
        </template>
      </section>

      <!-- 去年今日：今天剛好是以前某趟旅行的日期 -->
      <RouterLink v-if="memory" to="/passport" class="rounded-[18px] overflow-hidden bg-white border border-[#EDE6D3] flex items-stretch" data-test="today-on-this-day">
        <img v-if="memory.moment.photo" :src="memory.moment.photo" alt="" class="w-24 shrink-0 object-cover bg-[#F1EDE2]" />
        <div class="flex-1 min-w-0 px-4 py-3">
          <div class="text-xs text-[#8A6A1E] font-bold"><font-awesome-icon icon="fa-solid fa-clock-rotate-left" class="mr-1" />{{ memory.yearsAgo === 1 ? '去年' : `${memory.yearsAgo} 年前` }}的今天・{{ memory.title }}</div>
          <div class="mt-1 text-[15px] font-bold leading-snug line-clamp-2">{{ memory.moment.text }}</div>
        </div>
      </RouterLink>

      <!-- 旅行手札：旅途中和回國後都能貼；出發前從「更多」打開 -->
      <JournalCard v-if="phase.phase === 'after'" />

      <!-- 回國一週後：提醒看看旅行護照 -->
      <RouterLink v-if="showPassportCard" to="/passport" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-3 flex items-center gap-3" data-test="today-passport">
        <span class="w-10 h-10 shrink-0 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-passport" /></span>
        <span class="flex-1 min-w-0">
          <span class="block font-bold">旅行護照蓋好章了</span>
          <span class="block text-[13px] text-[#6E695F] truncate">{{ passportLine }}</span>
        </span>
        <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs text-[#6E695F]" />
      </RouterLink>

      <!-- 出發倒數：這個時間點該做的事（勾了會寫進清單的「行前準備」） -->
      <section v-if="!activeDay && (countdownTasks.length || bookingTodo)" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-3" data-test="today-countdown-tasks">
        <div class="flex items-center text-xs text-[#6E695F] mb-1">
          <span class="flex-1">出發前該做的事</span>
          <span class="tabular-nums">{{ packing.total - packing.left }} / {{ packing.total }}</span>
        </div>
        <ul>
          <!-- 預訂總表裡還沒訂的 -->
          <li v-if="bookingTodo" class="py-2 border-b border-[#F4F0E4] last:border-0">
            <RouterLink :to="{ path: '/', query: { bookings: 'todo' } }" class="flex items-center gap-3" data-test="countdown-bookings">
              <span class="w-6 h-6 rounded-md bg-[#FFF1C9] text-[#8A6A06] flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-calendar-check" class="text-xs" /></span>
              <span class="flex-1 min-w-0 text-[15px]">還有 {{ bookingTodo }} 筆待訂<span v-if="nextDeadline" class="text-xs text-[#8A8478]">・最早 {{ nextDeadline }} 前</span></span>
              <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs text-[#C9BF9F]" />
            </RouterLink>
          </li>
          <li v-for="t in countdownTasks" :key="t.id" class="flex items-center gap-3 py-2 border-b border-[#F4F0E4] last:border-0">
            <button type="button" role="checkbox" :aria-checked="isTaskDone(t.text)" :disabled="!store.canEditTrip"
              class="w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0"
              :class="isTaskDone(t.text) ? 'bg-[#2E2C29] border-[#2E2C29] text-white' : 'border-[#D8D2C2]'"
              :data-test="`countdown-task-${t.id}`"
              @click="store.setPreTripTask(t.text, !isTaskDone(t.text))">
              <font-awesome-icon v-if="isTaskDone(t.text)" icon="fa-solid fa-check" class="text-xs" />
            </button>
            <span class="flex-1 min-w-0 text-[15px]" :class="isTaskDone(t.text) ? 'line-through text-[#A39E92]' : ''">{{ t.text }}</span>
            <span v-if="t.from <= 1 && !isTaskDone(t.text)" class="text-[11px] font-bold text-red-500 shrink-0">今天</span>
            <a v-if="t.link" :href="t.link.url" target="_blank" rel="noopener" class="text-xs font-bold text-[#C99A12] shrink-0">{{ t.link.label }}</a>
            <RouterLink v-if="t.to" :to="{ path: t.to.path, query: t.to.query }" class="text-xs font-bold text-[#C99A12] shrink-0" :data-test="`countdown-go-${t.id}`">{{ t.to.label }}</RouterLink>
          </li>
        </ul>
      </section>

      <RouterLink v-if="!activeDay && phase.phase === 'before' && todoCount > 0" to="/checklist" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-3 flex items-center gap-3 text-[15px]" data-test="today-checklist">
        <font-awesome-icon icon="fa-solid fa-list-check" class="text-[#C99A12]" />
        <span class="flex-1 min-w-0">清單還有 {{ todoCount }} 件行前準備沒勾</span>
        <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs text-[#6E695F]" />
      </RouterLink>

      <!-- 還沒出發／已經回國：預覽旅途中的樣子 -->
      <section v-if="!activeDay && store.days.length" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-3">
        <div class="text-xs text-[#6E695F] mb-2">預覽旅途中的「今天」</div>
        <div class="flex gap-2 overflow-x-auto no-scrollbar">
          <button
            v-for="i in store.days.length" :key="i" type="button"
            class="shrink-0 h-9 px-3.5 rounded-full text-[13px] font-bold bg-[#F1ECDD] text-[#2E2C29]"
            :data-test="`today-preview-${i - 1}`"
            @click="previewIndex = i - 1"
          >Day {{ i }}</button>
        </div>
      </section>

      <template v-if="activeDay">
        <div v-if="previewIndex !== null && phase.phase !== 'during'" class="text-xs text-[#6E695F] -mt-2 flex items-center gap-2">
          預覽模式：用現在的時間看 Day {{ dayIndex + 1 }}
          <button type="button" class="font-bold text-[#C99A12]" data-test="today-preview-exit" @click="previewIndex = null">結束預覽</button>
        </div>

        <!-- 問候與今天的進度 -->
        <section class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-3.5" data-test="today-progress">
          <div class="flex items-baseline gap-2">
            <div class="flex-1 min-w-0 font-bold truncate">{{ greeting }}</div>
            <div class="shrink-0 text-xs text-[#6E695F] tabular-nums">{{ progress.done }} / {{ progress.total }} 站</div>
          </div>
          <div class="mt-2 h-2 rounded-full bg-[#F1EDE2] overflow-hidden">
            <div class="h-full rounded-full bg-gradient-to-r from-[#E6B422] to-[#F3A33A] transition-all duration-700" :style="{ width: progress.pct + '%' }"></div>
          </div>
          <div class="mt-2 flex items-center gap-1" aria-label="旅程進度">
            <span
              v-for="i in store.days.length" :key="i"
              class="h-1.5 flex-1 rounded-full"
              :class="i - 1 < dayIndex ? 'bg-[#2E2C29]' : i - 1 === dayIndex ? 'bg-[#E6B422]' : 'bg-[#E8E2D2]'"
            ></span>
            <span class="ml-1.5 text-[11px] text-[#6E695F] shrink-0">第 {{ dayIndex + 1 }} 天，共 {{ store.days.length }} 天</span>
          </div>
        </section>

        <!-- 下一站 -->
        <section class="rounded-[18px] bg-[#2E2C29] text-white px-5 py-5" data-test="today-next">
          <template v-if="nowNext.next">
            <div class="flex items-center gap-2 text-[13px] text-[#E8D9A8]">
              <span>下一站・{{ nowNext.next.time }}</span>
              <span v-if="nowNext.current" class="truncate text-[#BDB8AD]">（現在：{{ nowNext.current.title }}）</span>
            </div>
            <div class="mt-1 text-[24px] leading-tight font-black">{{ nowNext.next.title }}</div>
            <div v-if="nowNext.next.location" class="text-[13px] text-[#D7D2C6] truncate"><font-awesome-icon icon="fa-solid fa-location-dot" class="text-[11px]" /> {{ nowNext.next.location }}</div>
            <div class="mt-3 text-[30px] leading-tight font-black text-[#F3D06B]" data-test="today-leave">{{ leaveText(nowNext.leaveInMinutes) }}</div>
            <div class="text-[13px] text-[#D7D2C6]">{{ departureTime(nowNext.next) }} 出發</div>

            <!-- 怎麼去 -->
            <ol v-if="nowNext.next.transports?.length" class="mt-3 flex flex-col gap-1.5" data-test="today-transports">
              <li v-for="(t, i) in nowNext.next.transports" :key="i" class="flex items-center gap-2.5 text-[13px]">
                <span class="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center shrink-0"><font-awesome-icon :icon="getTransportIcon(t.type)" class="text-xs" /></span>
                <span class="font-bold truncate">{{ legTitle(t) }}</span>
                <span v-if="t.direction" class="text-[#BDB8AD] truncate">往 {{ t.direction }}</span>
                <span class="ml-auto tabular-nums text-[#D7D2C6] shrink-0">{{ t.dep }}<template v-if="legArrival(t)">→{{ legArrival(t) }}</template></span>
                <span v-if="t.platform" class="shrink-0 px-1.5 rounded bg-white/10 text-[11px]">{{ t.platform }} 號月台</span>
              </li>
            </ol>

            <div class="mt-4 flex gap-2">
              <a :href="directionsUrl(nowNext.next)" target="_blank" rel="noopener" class="flex-1 h-11 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold flex items-center justify-center gap-2" data-test="today-navigate">
                <font-awesome-icon icon="fa-solid fa-diamond-turn-right" />導航
              </a>
              <RouterLink :to="{ path: '/', query: { day: String(dayIndex) } }" class="h-11 px-4 rounded-xl bg-white/10 font-bold flex items-center justify-center gap-2">
                <font-awesome-icon icon="fa-solid fa-suitcase-rolling" />整天行程
              </RouterLink>
            </div>
            <button v-if="aiAvailable && isFoodStop" type="button" class="mt-2 w-full h-10 rounded-xl bg-white/10 text-sm font-bold flex items-center justify-center gap-2" data-test="today-snap-menu" @click="openAiSnap('menu')">
              <font-awesome-icon icon="fa-solid fa-language" />看不懂菜單？拍下來翻譯
            </button>
            <div v-if="photoTip" class="mt-3 text-[12px] text-[#D7D2C6]" data-test="today-photo-tip"><font-awesome-icon icon="fa-solid fa-camera" class="text-[11px]" /> 拍照：{{ photoTip }}</div>
          </template>
          <template v-else-if="nowNext.current">
            <div class="text-[13px] text-[#E8D9A8]">現在</div>
            <div class="mt-1 text-[24px] leading-tight font-black">{{ nowNext.current.title }}</div>
            <div class="text-[13px] text-[#D7D2C6]">今天最後一站，慢慢玩</div>
          </template>
          <template v-else>
            <div class="text-[13px] text-[#E8D9A8]">{{ activeDay.events.length ? '今天的行程都走完了' : '今天沒有排行程' }}</div>
            <div class="mt-1 text-[22px] leading-tight font-black">{{ tomorrowFirst ? `明天 ${tomorrowFirst.time}：${tomorrowFirst.title}` : '好好休息' }}</div>
          </template>
        </section>

        <!-- 計畫有變：AI 現場重排今天剩下的 -->
        <section v-if="aiAvailable && store.canEditTrip && remainingCount" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-3" data-test="today-replan">
          <div class="flex items-center text-xs text-[#6E695F] mb-2">
            <span class="flex-1">計畫有變？AI 幫你重排今天剩下的 {{ remainingCount }} 站</span>
            <button v-if="lastReplan && lastReplan.dayIndex === dayIndex" type="button" class="font-bold text-[#C99A12]" data-test="today-replan-undo" @click="undoReplan">復原剛剛的重排</button>
          </div>
          <div class="flex gap-2 overflow-x-auto no-scrollbar">
            <button v-for="r in REPLAN_REASONS" :key="r.id" type="button"
              class="shrink-0 h-10 px-3 rounded-xl bg-[#F4F0E4] text-sm font-bold flex items-center gap-1.5"
              :data-test="`today-replan-${r.id}`" @click="openReplan(r.id)">
              <font-awesome-icon :icon="r.icon" class="text-[#C99A12]" />{{ r.label }}
            </button>
          </div>
        </section>

        <!-- 逐小時天氣 -->
        <section v-if="weather?.hours.length" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-3" data-test="today-hourly">
          <div class="flex items-center gap-2 text-xs text-[#6E695F]">
            <span class="flex-1">今天天氣・{{ weather.label }}</span>
            <span v-if="rainyHours.length" class="text-sky-600 font-bold"><font-awesome-icon icon="fa-solid fa-umbrella" /> {{ rainyHours[0] }} 點左右可能下雨，記得帶傘</span>
          </div>
          <div class="mt-2 grid grid-cols-6 gap-1 text-center">
            <div v-for="h in weather.hours" :key="h.hour" class="rounded-xl py-1.5" :class="h.rain !== null && h.rain >= 50 ? 'bg-sky-50' : ''">
              <div class="text-[11px] text-[#6E695F] tabular-nums">{{ h.hour }}:00</div>
              <font-awesome-icon :icon="h.icon" class="my-1 text-[#E6B422]" />
              <div class="text-sm font-bold tabular-nums">{{ h.temp }}°</div>
              <div v-if="h.rain !== null" class="text-[10px] text-sky-600 tabular-nums">{{ h.rain }}%</div>
            </div>
          </div>
        </section>

        <!-- 今晚住哪 -->
        <section v-if="stay" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-4 flex items-start gap-3" data-test="today-stay">
          <span class="w-10 h-10 rounded-xl bg-purple-50 text-purple-500 flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-bed" /></span>
          <div class="flex-1 min-w-0">
            <div class="text-xs text-[#6E695F]">今晚住</div>
            <div class="font-bold truncate">{{ stay.title }}</div>
            <div class="text-xs text-[#6E695F] truncate">{{ stay.location }}<template v-if="stay.stayInfo?.checkIn">・{{ stay.stayInfo.checkIn }} 入住</template></div>
            <div v-if="stay.stayInfo?.notes" class="text-xs text-[#6E695F] mt-0.5">{{ stay.stayInfo.notes }}</div>
          </div>
          <a :href="directionsUrl(stay)" target="_blank" rel="noopener" class="w-10 h-10 rounded-full bg-[#F4F0E4] flex items-center justify-center shrink-0" aria-label="導航到住宿">
            <font-awesome-icon icon="fa-solid fa-diamond-turn-right" />
          </a>
        </section>

        <!-- 回住宿的末班車：AI 查或自己填，旅途提醒會在末班前 40 分鐘通知 -->
        <LastTrainCard v-if="stay || activeDay.lastTrain" :dayIndex="dayIndex" :stay="stay" :isoDate="isoDate" :place="store.destination.placeZh || placeName"
          :canEdit="store.canEditTrip" :aiAvailable="aiAvailable" />

        <!-- 今天花了多少 -->
        <section class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-4 flex items-center gap-3" data-test="today-spend">
          <span class="w-10 h-10 rounded-xl bg-amber-50 text-[#C99A12] flex items-center justify-center shrink-0"><font-awesome-icon icon="fa-solid fa-wallet" /></span>
          <RouterLink to="/accounting" class="flex-1 min-w-0">
            <div class="text-xs text-[#6E695F]">今天花了・{{ spend.count }} 筆</div>
            <div class="text-xl font-black tabular-nums">{{ money(spend.total) }}<span v-if="planned" class="ml-1.5 text-xs font-normal text-[#6E695F]">／預估 {{ money(planned) }}</span></div>
            <div v-if="planned" class="mt-1.5 h-1.5 rounded-full bg-[#F1EDE2] overflow-hidden" data-test="today-budget-bar">
              <div class="h-full rounded-full" :class="spend.total > planned ? 'bg-rose-400' : 'bg-emerald-400'" :style="{ width: Math.min(100, Math.round(spend.total / planned * 100)) + '%' }"></div>
            </div>
            <div v-if="planned && spend.total > planned" class="mt-1 text-[11px] text-rose-500">比預估多花 {{ money(spend.total - planned) }}</div>
          </RouterLink>
          <button v-if="store.canEditExpenses && aiAvailable" type="button" class="h-10 w-10 rounded-xl bg-[#F4F0E4] flex items-center justify-center shrink-0" aria-label="拍收據記帳" data-test="today-snap-receipt" @click="store.guardExpense() && openAiSnap('receipt')">
            <font-awesome-icon icon="fa-solid fa-camera" />
          </button>
          <button v-if="store.canEditExpenses" type="button" class="h-10 px-4 rounded-xl bg-[#2E2C29] text-white text-sm font-bold flex items-center gap-1.5 shrink-0" data-test="today-add-expense" @click="store.guardExpense() && (expenseOpen = true)">
            <font-awesome-icon icon="fa-solid fa-plus" />記一筆
          </button>
        </section>

        <!-- 今天的行程 -->
        <section class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-3" data-test="today-timeline">
          <div class="text-xs text-[#6E695F] mb-1">今天的行程</div>
          <ol>
            <li v-for="e in sortedEvents" :key="e.id || e.title + e.time" class="flex items-center gap-3 py-2 border-b border-[#F4F0E4] last:border-0" :class="statusOf(e) === 'done' ? 'opacity-45' : ''">
              <span class="w-12 text-sm tabular-nums font-bold shrink-0" :class="statusOf(e) === 'next' ? 'text-[#C99A12]' : ''">{{ e.time }}</span>
              <span class="w-2 h-2 rounded-full shrink-0" :class="statusOf(e) === 'now' ? 'bg-emerald-500' : statusOf(e) === 'next' ? 'bg-[#E6B422]' : 'bg-[#D8D2C2]'"></span>
              <span class="flex-1 min-w-0 truncate text-[15px]" :class="statusOf(e) === 'done' ? 'line-through' : ''">{{ e.title }}</span>
              <span v-if="statusOf(e) === 'now'" class="text-[11px] font-bold text-emerald-600 shrink-0">進行中</span>
            </li>
          </ol>
          <div v-if="!sortedEvents.length" class="py-3 text-sm text-[#6E695F]">今天沒有排行程</div>
        </section>

        <!-- 晚上的回顧：今天最喜歡哪一站 -->
        <section v-if="showRecap" class="rounded-[18px] bg-gradient-to-br from-[#FFF6DC] to-[#FDE9D2] border border-[#F1DDB0] px-4 py-4" data-test="today-recap">
          <template v-if="activeDay.highlight && !editingRecap">
            <div class="text-xs text-[#8A6A1E]">今天的亮點</div>
            <div class="mt-0.5 text-lg font-black"><font-awesome-icon icon="fa-solid fa-star" class="text-[#E6B422]" /> {{ activeDay.highlight.title }}</div>
            <div v-if="activeDay.highlight.note" class="text-sm text-[#55504A] mt-0.5">「{{ activeDay.highlight.note }}」</div>
            <button v-if="store.canEditTrip" type="button" class="mt-2 text-xs font-bold text-[#8A6A1E]" @click="startRecap">改一下</button>
          </template>
          <template v-else>
            <div class="font-bold">今天最喜歡哪一站？</div>
            <div class="text-xs text-[#8A6A1E]">記下來，回國後在旅遊小冊和回憶裡都看得到</div>
            <div class="mt-2.5 flex flex-wrap gap-1.5">
              <button
                v-for="e in sortedEvents" :key="'r' + (e.id || e.title)" type="button"
                class="h-8 px-3 rounded-full text-[13px] border"
                :class="recapPick === e.title ? 'bg-[#2E2C29] text-white border-[#2E2C29] font-bold' : 'bg-white/70 border-[#E8D4A4]'"
                :data-test="`today-recap-pick`"
                @click="recapPick = e.title"
              >{{ e.title }}</button>
            </div>
            <div v-if="recapPick" class="mt-2.5 flex gap-2">
              <input v-model="recapNote" maxlength="80" class="flex-1 min-w-0 h-10 px-3 rounded-xl border border-[#E8D4A4] bg-white text-sm" placeholder="一句話（可不填）" data-test="today-recap-note" />
              <button type="button" class="h-10 px-4 rounded-xl bg-[#2E2C29] text-white text-sm font-bold" data-test="today-recap-save" @click="saveRecap">記下來</button>
            </div>
          </template>
        </section>

        <!-- 一分鐘日記：每人每天一篇，旅伴的也看得到 -->
        <section v-if="showDiary" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-4" data-test="today-diary">
          <div class="flex items-center gap-2">
            <div class="flex-1 min-w-0">
              <div class="font-bold">一分鐘日記</div>
              <div class="text-xs text-[#6E695F]">{{ diaryStreak > 1 ? `已經連續 ${diaryStreak} 天` : diaryNudge ? '今天過得如何？選張照片、寫一句話' : '隨時都能寫，晚上再補也可以' }}</div>
            </div>
            <button type="button" class="h-10 px-4 rounded-xl text-sm font-bold shrink-0"
              :class="diaryNudge ? 'bg-[#2E2C29] text-white' : 'bg-[#F4F0E4]'" data-test="today-diary-write" @click="diaryOpen = true">
              <font-awesome-icon :icon="myDiary ? 'fa-solid fa-pen' : 'fa-solid fa-feather'" class="mr-1.5" />{{ myDiary ? '改一下' : '寫今天' }}
            </button>
          </div>
          <div v-for="e in dayDiaries" :key="e.uid" class="mt-3 pt-3 border-t border-[#F4F0E4]" data-test="today-diary-entry">
            <div class="text-xs text-[#6E695F] flex items-center gap-1.5">
              <span class="font-bold text-[#33312D]">{{ e.uid === diary.myId ? '我' : diaryName(e.uid, e.name) }}</span>
              <span v-if="moodOf(e.mood)" class="text-base leading-none">{{ moodOf(e.mood)!.emoji }}</span>
              <span v-if="ratingCount(e).up" class="text-[#3E5A28]"><font-awesome-icon icon="fa-solid fa-thumbs-up" /> {{ ratingCount(e).up }}</span>
              <span v-if="ratingCount(e).down" class="text-[#B4533A]"><font-awesome-icon icon="fa-solid fa-thumbs-down" /> {{ ratingCount(e).down }}</span>
            </div>
            <p v-if="e.text" class="text-[15px] mt-0.5">「{{ e.text }}」</p>
            <div v-if="e.photos.length" class="mt-2 grid grid-cols-3 gap-1.5">
              <a v-for="p in e.photos" :key="p.url" :href="p.url" target="_blank" rel="noopener" class="aspect-square rounded-lg overflow-hidden bg-black/5">
                <img :src="p.url" alt="日記照片" class="w-full h-full object-cover" loading="lazy" />
              </a>
            </div>
          </div>
        </section>

        <!-- 旅行手札 -->
        <JournalCard />

        <!-- 明天預告 -->
        <section v-if="tomorrow" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-4" data-test="today-tomorrow">
          <div class="flex items-center gap-2">
            <div class="flex-1 text-xs text-[#6E695F]">明天預告・Day {{ dayIndex + 2 }}・{{ tomorrow.count }} 站</div>
            <RouterLink :to="{ path: '/', query: { day: String(dayIndex + 1) } }" class="text-xs font-bold text-[#C99A12]">看行程</RouterLink>
          </div>
          <div v-if="tomorrow.first" class="mt-1 font-bold truncate">{{ tomorrow.first.time }} {{ tomorrow.first.title }}</div>
          <div class="mt-1.5 flex flex-wrap gap-1.5 text-[12px]">
            <span v-if="tomorrow.early" class="px-2 py-0.5 rounded-full bg-amber-50 text-[#9A6B00]"><font-awesome-icon icon="fa-solid fa-alarm-clock" /> 早上出發，今晚早點睡</span>
            <span v-if="tomorrow.newStay" class="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700"><font-awesome-icon icon="fa-solid fa-suitcase" /> 要換住宿：{{ tomorrow.newStay.title }}，記得收行李</span>
          </div>
        </section>

        <!-- 最後一天晚上：先偷看回顧 -->
        <RouterLink v-if="isLastDay && showRecap" to="/recap" class="rounded-[18px] bg-[#2E2C29] text-white px-4 py-4 flex items-center gap-3" data-test="today-recap-peek">
          <font-awesome-icon icon="fa-solid fa-images" class="text-xl text-[#E6B422]" />
          <span class="flex-1 min-w-0">
            <span class="block font-bold">最後一晚了，先偷看回顧</span>
            <span class="block text-[12px] text-[#BDB8AD]">足跡、每天的亮點、花費、愛店與雷點都整理好了</span>
          </span>
          <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs text-[#BDB8AD]" />
        </RouterLink>
      </template>
    </div>

    <DiaryModal v-if="activeDay" :isOpen="diaryOpen" :dayIndex="dayIndex" :date="isoDate" @close="diaryOpen = false" />
    <ReplanModal v-if="activeDay" :isOpen="replanOpen" :dayIndex="dayIndex" :nowMin="nowMinutes(now)" :weather="weatherText" :stay="stay"
      :initialReason="replanReason" @close="replanOpen = false" @applied="lastReplan = $event" />
    <ExpenseModal :isOpen="expenseOpen" :initialData="null" @close="expenseOpen = false" @save="saveExpense" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useTripStore } from '../stores/trip.ts'
import type { Event, Expense, Transport } from '../stores/types'
import ExpenseModal from '../components/ExpenseModal.vue'
import DiaryModal from '../components/DiaryModal.vue'
import { diary, diaryName, entriesOn, MOODS, myEntry, streak, type DiaryEntry } from '../services/diary'
import ReplanModal from '../components/ReplanModal.vue'
import JournalCard from '../components/journal/JournalCard.vue'
import LastTrainCard from '../components/today/LastTrainCard.vue'
import { REPLAN_REASONS, remainingEvents, type ReplanReason } from '../services/replan'
import {
  dayIsoDate, departureTime, directionsUrl, findNowNext, leaveText, nowMinutes, plannedSpend, spendOn, tomorrowSummary, tonightStay, tripPhase
} from '../utils/today'
import { getTransportIcon, getTransportTitle, legArrival } from '../utils/transportDisplay'
import { getDayLight, lightHint } from '../utils/sunTimes'
import { fetchDayWeather, type DayWeather } from '../services/weather'
import { expensesInCurrency } from '../utils/settlementUtil'
import { openAiSnap } from '../composables/useAiSnap'
import { COUNTDOWN_TASKS, tasksFor } from '../data/countdownTasks'
import { listBookings, shortDate } from '../utils/booking'
import { useAiAvailable } from '../composables/useAiAvailable'
import { passportEntries } from '../services/passport'
import { onThisDay, passportTotals } from '../utils/passport'
import { localIsoDate } from '../utils/today'
import SuitcaseScene from '../components/mascot/SuitcaseScene.vue'

const store = useTripStore()
const aiAvailable = useAiAvailable()

// 每 30 秒更新一次現在時間（倒數會跟著變）
const now = ref(new Date())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => { now.value = new Date() }, 30_000) })
onUnmounted(() => clearInterval(timer))

const phase = computed(() => tripPhase(store.startDate, store.days.length, now.value))

// 旅行護照：去年今日、回國超過 7 天的護照卡
const memory = computed(() => onThisDay(passportEntries.value, localIsoDate(now.value)))
const passportList = computed(() => Object.values(passportEntries.value))
const showPassportCard = computed(() => phase.value.phase === 'after' && phase.value.daysSince > 7 && passportList.value.length > 0)
const passportLine = computed(() => {
  const t = passportTotals(passportList.value)
  return `${t.countries} 個國家・${t.cities} 座城市・${t.days} 天旅行`
})
const previewIndex = ref<number | null>(null)
const dayIndex = computed(() => phase.value.phase === 'during' ? phase.value.dayIndex : (previewIndex.value ?? -1))
const activeDay = computed(() => store.days[dayIndex.value] || null)
const isoDate = computed(() => dayIndex.value >= 0 ? dayIsoDate(store.startDate, dayIndex.value) : '')

const placeName = computed(() => store.destination.city || store.destination.country)
const startLabel = computed(() => store.days[0]?.dateStr || store.startDate)
const heading = computed(() => activeDay.value ? `Day ${dayIndex.value + 1}・${activeDay.value.dateStr}` : '今天')

const sortedEvents = computed(() => [...(activeDay.value?.events || [])].sort((a, b) => a.time.localeCompare(b.time)))
const nowNext = computed(() => findNowNext(activeDay.value?.events || [], nowMinutes(now.value)))
const statusOf = (e: Event) => {
  if (e === nowNext.value.current) return 'now'
  if (e === nowNext.value.next) return 'next'
  const nextIdx = nowNext.value.next ? sortedEvents.value.indexOf(nowNext.value.next) : sortedEvents.value.length
  return sortedEvents.value.indexOf(e) < nextIdx ? 'done' : 'later'
}
const tomorrowFirst = computed(() => {
  const d = store.days[dayIndex.value + 1]
  return d ? [...d.events].sort((a, b) => a.time.localeCompare(b.time))[0] || null : null
})

const stay = computed(() => isoDate.value ? tonightStay(store.days, isoDate.value) : null)

const base = computed(() => store.settings.currency || 'JPY')
const money = (n: number) => `${store.currencies[base.value]?.symbol || ''}${Math.round(n).toLocaleString()}`
const spend = computed(() => {
  const key = activeDay.value?.dateStr.split(' ')[0] || ''
  return spendOn(store.expenses, key, base.value, store.currencies)
})
const planned = computed(() => plannedSpend(activeDay.value?.events || [], base.value, store.currencies))

// 問候與進度
const greeting = computed(() => {
  const h = now.value.getHours()
  const hello = h < 11 ? '早安' : h < 17 ? '午安' : '晚安'
  const left = sortedEvents.value.length - progress.value.done
  if (!sortedEvents.value.length) return `${hello}，今天是自由行`
  return left > 0 ? `${hello}，今天還有 ${left} 個地方要去` : `${hello}，今天的行程都走完了`
})
const progress = computed(() => {
  const total = sortedEvents.value.length
  const done = sortedEvents.value.filter(e => statusOf(e) === 'done').length
  return { done, total, pct: total ? Math.round(done / total * 100) : 0 }
})
const rainyHours = computed(() => (weather.value?.hours || []).filter(h => h.rain !== null && h.rain >= 50 && h.hour >= now.value.getHours() - 3).map(h => h.hour))

const isLastDay = computed(() => dayIndex.value >= 0 && dayIndex.value === store.days.length - 1)

// 明天預告
const tomorrow = computed(() => dayIndex.value >= 0 ? tomorrowSummary(store.days, dayIndex.value, store.startDate) : null)

// 晚上的回顧（19 點後或今天行程都走完；已經記過就一直顯示）
const showRecap = computed(() => !!activeDay.value && sortedEvents.value.length > 0
  && (!!activeDay.value.highlight || now.value.getHours() >= 19 || (!nowNext.value.next && !nowNext.value.current)))
const recapPick = ref('')
const recapNote = ref('')
const editingRecap = ref(false)
const startRecap = () => {
  recapPick.value = activeDay.value?.highlight?.title || ''
  recapNote.value = activeDay.value?.highlight?.note || ''
  editingRecap.value = true
}
const saveRecap = () => {
  if (!recapPick.value) return
  store.setDayHighlight(dayIndex.value, { title: recapPick.value, note: recapNote.value })
  editingRecap.value = false
  recapPick.value = ''
  recapNote.value = ''
}

const tripSpend = computed(() =>
  expensesInCurrency(store.expenses.filter(e => e.category !== 'settlement'), base.value, store.currencies).reduce((s, e) => s + (Number(e.amount) || 0), 0))
const highlights = computed(() => store.days
  .map((d, i) => d.highlight ? { day: i + 1, ...d.highlight } : null)
  .filter((h): h is { day: number; title: string; note?: string } => !!h))
const countdownTasks = computed(() => phase.value.phase === 'before' ? tasksFor(phase.value.daysUntil, store.destination.id) : [])
const preTripItems = computed(() => store.checklists.find(c => c.id === 'pre-trip')?.items || [])
// 預訂：待訂幾筆；住宿和機票都標了「已訂」時，「訂好機票與住宿」自動算完成
const bookingItems = computed(() => listBookings(store.days, store.startDate))
const bookingTodo = computed(() => (phase.value.phase === 'before' ? bookingItems.value.filter(i => i.booking.status === 'todo').length : 0))
const nextDeadline = computed(() => {
  const d = bookingItems.value.filter(i => i.booking.status === 'todo' && i.booking.deadline).map(i => i.booking.deadline!).sort()[0]
  return d ? shortDate(d) : ''
})
const staysAndFlightsBooked = computed(() => {
  const list = store.days.flatMap(d => d.events || []).filter(e => e.category === 'stay' || e.category === 'flight')
  return list.length > 0 && list.every(e => e.booking?.status === 'booked')
})
const BOOKING_TASK = COUNTDOWN_TASKS.find(t => t.id === 'booking')?.text
const isTaskDone = (text: string) => (text === BOOKING_TASK && staysAndFlightsBooked.value) || preTripItems.value.some(i => i.text === text && i.checked)
const countdownDone = computed(() => countdownTasks.value.filter(t => isTaskDone(t.text)).length)
/** 收行李：下面「出發前該做的事」還剩幾件；有待訂的預訂也算一件 */
const packing = computed(() => {
  const booking = bookingTodo.value ? 1 : 0, total = countdownTasks.value.length + booking
  return { total, left: total - countdownDone.value }
})
const packingLine = computed(() => packing.value.left ? `還差 ${packing.value.left} 件，箱子才關得起來`
  : !packing.value.total ? '還早，先好好期待'
  : phase.value.phase === 'before' && phase.value.daysUntil <= 1 ? '箱子關好了，等出發' : '目前該做的都好了')
const todoCount = computed(() => (store.checklists.find(c => c.id === 'pre-trip')?.items || []).filter(i => !i.checked).length)

// 天氣：用今天第一個有座標的地點（沒有就用今晚住宿）
const weatherSpot = computed(() => {
  const e = sortedEvents.value.find(ev => ev.lat && ev.lng) || stay.value
  return e?.lat && e?.lng ? { lat: e.lat, lng: e.lng } : null
})
const weather = ref<DayWeather | null>(null)
watch([weatherSpot, isoDate], async ([spot, date]) => {
  weather.value = null
  if (!spot || !date) return
  const result = await fetchDayWeather(spot.lat, spot.lng, date)
  if (weatherSpot.value === spot && isoDate.value === date) weather.value = result
}, { immediate: true })

// 拍照點子：下一站是景點時，依日出日落給一句光線建議
const photoTip = computed(() => {
  const e = nowNext.value.next
  if (!e || e.category !== 'fun' || !e.lat || !e.lng || !isoDate.value) return ''
  const [y, m, d] = isoDate.value.split('-').map(Number)
  return lightHint(e.time, getDayLight(new Date(y, m - 1, d), e.lat, e.lng)).text
})

// 下一站或現在是吃飯的地方：提供拍菜單翻譯
const isFoodStop = computed(() => [nowNext.value.next, nowNext.value.current].some(e => e?.category === 'food'))

// 交通段標題：有路線名稱就用路線名稱（例如「特急 由布院之森 1 號」），比車次號好懂
const legTitle = (t: Transport) => (['public', 'express', 'ferry'].includes(t.type) && t.line) ? t.line : getTransportTitle(t)

// 一分鐘日記：晚上的回顧時段，或今天已經有人寫了
const diaryOpen = ref(false)
const dayDiaries = computed(() => isoDate.value ? entriesOn(isoDate.value) : [])
const myDiary = computed(() => isoDate.value ? myEntry(isoDate.value) : null)
// 日記隨時都能寫、能改；傍晚以後或今天行程走完才用醒目的樣式提醒
const showDiary = computed(() => !!activeDay.value)
const diaryNudge = computed(() => !myDiary.value && (now.value.getHours() >= 17 || (!nowNext.value.next && !nowNext.value.current)))
const diaryStreak = computed(() => streak(store.days.map((_, i) => dayIsoDate(store.startDate, i)), isoDate.value))
const moodOf = (id: string) => MOODS.find(m => m.id === id)
const ratingCount = (e: DiaryEntry) => {
  const v = Object.values(e.ratings || {})
  return { up: v.filter(r => r === 'up').length, down: v.filter(r => r === 'down').length }
}
// AI 現場重排
const replanOpen = ref(false)
const replanReason = ref<ReplanReason>('late')
const lastReplan = ref<{ dayIndex: number; snapshot: { events: Event[]; backups: Event[] } } | null>(null)
const remainingCount = computed(() => remainingEvents(activeDay.value?.events || [], nowMinutes(now.value)).length)
const openReplan = (r: ReplanReason) => { replanReason.value = r; replanOpen.value = true }
const undoReplan = () => {
  if (!lastReplan.value) return
  store.undoReplan(lastReplan.value.dayIndex, lastReplan.value.snapshot)
  lastReplan.value = null
}
const weatherText = computed(() => {
  const w = weather.value
  if (!w) return ''
  const rainy = w.hours.filter(h => h.rain !== null && h.rain >= 50).map(h => `${h.hour} 點`)
  return `${w.label}，${w.min}–${w.max}°C${rainy.length ? `，${rainy.join('、')}可能下雨` : ''}`
})

const expenseOpen = ref(false)
const saveExpense = (data: Expense) => {
  store.addExpenseRecord(data)
  expenseOpen.value = false
}
</script>
