<template>
  <!-- 「今天」：旅途中打開就知道下一步（下一站、幾點出門、怎麼去、今晚住哪、今天花多少） -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]" ref="page" data-test="today-view">
    <!-- 手機旅途中：上面是一站一張的大卡片，其他往下捲；每一塊的順序跟著時間換（ord） -->
    <div class="mx-auto px-3.5 lg:px-6 pb-[calc(120px+env(safe-area-inset-bottom))] flex flex-col" :class="[activeDay ? 'max-w-[1160px]' : 'max-w-[720px]', phoneDay ? 'gap-2.5' : 'pt-4 lg:pt-6 gap-4']">

      <!-- 標題 -->
      <header v-if="phoneDay" class="sticky top-0 z-20 -mx-3.5 -mb-2.5 pl-4 pr-1.5 h-[54px] bg-[#FDFCF6] flex items-center">
        <button type="button" class="flex-1 min-w-0 h-11 flex items-center gap-2 text-left" aria-label="切換行程" @click="tripsOpen = true">
          <h1 class="text-[19px] font-black truncate" data-test="today-day">第 {{ dayIndex + 1 }} 天，{{ dateText(activeDay!.dateStr) }}</h1><font-awesome-icon icon="fa-solid fa-chevron-down" class="shrink-0 text-xs text-[#6A645A]" />
        </button>
        <button type="button" class="w-11 h-11 shrink-0 text-lg" aria-label="找東西" data-test="phone-find" @click="openFind()"><font-awesome-icon icon="fa-solid fa-magnifying-glass" /></button>
        <RouterLink :to="{ path: '/', query: { day: String(dayIndex) } }" class="w-11 h-11 shrink-0 text-lg grid place-items-center" aria-label="看整天行程" data-test="today-list"><font-awesome-icon icon="fa-solid fa-list" /></RouterLink>
        <button type="button" class="w-11 h-11 shrink-0 text-lg" aria-label="設定：打開 App 先看哪一頁" data-test="today-settings" @click="store.setSettingsOpen(true, 'prefs')"><font-awesome-icon icon="fa-solid fa-sliders" /></button>
      </header>
      <header v-else class="flex items-center gap-2">
        <div class="flex-1 min-w-0">
          <div class="text-[13px] text-[#6E695F] truncate" data-test="today-day">{{ activeDay ? `第 ${dayIndex + 1} 天，${activeDay.dateStr}` : store.title || '我的旅程' }}<template v-if="placeName">・{{ placeName }}</template></div>
          <h1 class="text-[23px] lg:text-[28px] leading-snug font-black" data-test="today-title">{{ heading }}</h1>
        </div>
        <button type="button" class="w-11 h-11 shrink-0 rounded-[14px] bg-[#F3ECDA] flex items-center justify-center" aria-label="設定：打開 App 先看哪一頁" data-test="today-settings" @click="store.setSettingsOpen(true, 'prefs')">
          <font-awesome-icon icon="fa-solid fa-sliders" />
        </button>
      </header>

      <MeetCard :now="now" :day="dayIndex" />
      <SecretStrip v-if="secretOn" :now="now" />
      <ParkedCards :now="now" />

      <!-- 還沒出發／已經回國：倒數或回顧，並可預覽旅途中的樣子 -->
      <!-- 出發前：阿琵收行李，下面的事勾一件，箱子就關起來一點 -->
      <section v-if="!activeDay && phase.phase === 'before'" class="rounded-[18px] overflow-hidden bg-[#F6D48A] text-[#3D2E06]" data-tour="today" data-test="today-phase">
        <div class="px-5 pt-4">
          <div class="text-[13px]">再 <b class="text-[17px] font-black tabular-nums">{{ phase.daysUntil }}</b> 天出發・{{ startLabel }}・共 {{ store.days.length }} 天</div>
          <div class="text-[22px] leading-snug font-black" data-test="today-packing" aria-live="polite">{{ packingLine }}</div>
        </div>
        <SuitcaseScene :left="packing.left" :total="packing.total" class="h-[262px] sm:h-[316px]" />
      </section>
      <section v-else-if="!activeDay" class="rounded-[18px] bg-[#2E2C29] text-white px-5 py-5" data-tour="today" data-test="today-phase">
        <template v-if="phase.phase === 'after'">
          <div class="text-[13px] text-[#E8D9A8]">旅程結束了</div>
          <div class="text-[28px] leading-tight font-black">回國第 {{ phase.daysSince }} 天</div>
          <div class="text-[13px] text-[#D7D2C6]">整趟花費 {{ money(tripSpend) }}</div>
          <div v-if="highlights.length" class="mt-3 flex flex-col gap-1" data-test="today-highlights">
            <div class="text-xs text-[#E8D9A8]">每天的亮點</div>
            <div v-for="h in highlights" :key="h.day" class="text-[13px] truncate"><span class="text-[#BDB8AD]">Day {{ h.day }}</span>　<font-awesome-icon icon="fa-solid fa-star" class="text-[#E6B422] text-[11px]" /> {{ h.title }}<span v-if="h.note" class="text-[#BDB8AD]">・{{ h.note }}</span></div>
          </div>
          <RouterLink to="/recap" class="mt-4 h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-bold flex items-center justify-center gap-2" data-test="today-recap" :style="ord('fav')">
            <font-awesome-icon icon="fa-solid fa-images" />{{ store.title || '這趟' }}的回顧做好了，來看看
          </RouterLink>
          <button v-if="canArchive(tripMeta) && !askArchive" type="button" class="mt-1 -mb-2 w-full h-11 text-sm text-[#D7D2C6] flex items-center justify-center gap-2" data-test="today-archive" @click="openArchive(store.id)">
            <font-awesome-icon icon="fa-solid fa-box-archive" class="text-xs" />{{ store.isArchived ? '已封存・解除封存' : '封存這趟' }}
          </button>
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

      <!-- 回國一週後提醒一次：要不要封存 -->
      <section v-if="askArchive" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-3.5" data-test="today-archive-ask">
        <div class="font-bold"><font-awesome-icon icon="fa-solid fa-box-archive" class="text-[#C99A12] mr-1.5" />要把這趟封存起來嗎？</div>
        <p class="mt-0.5 text-[13px] leading-relaxed text-[#6E695F]">封存後大家只能看，不會不小心改到。回顧、手札和日記照樣能用，隨時可以解除。</p>
        <div class="mt-2.5 flex gap-2">
          <button type="button" class="h-11 px-4 rounded-xl bg-[#F5F0E3] text-sm font-bold" data-test="today-archive-later" @click="skipArchiveReminder(store.id)">先不用</button>
          <button type="button" class="flex-1 h-11 rounded-xl bg-[#2E2C29] text-white text-sm font-bold" @click="openArchive(store.id)">封存</button>
        </div>
      </section>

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

      <!-- 明天就出發：先看第一天的地方有沒有警報 -->
      <AlertCard v-if="!activeDay && phase.phase === 'before' && phase.daysUntil === 1" :now="now" :today="-1" />
      <RainCard v-if="!activeDay && phase.phase === 'before'" :now="now" />

      <!-- 出發前一晚也能用床頭鐘 -->
      <button v-if="!activeDay && phase.phase === 'before' && phase.daysUntil === 1" type="button" class="min-h-[52px] w-full px-4 rounded-[18px] bg-[#36416A] text-[#FFF6E2] flex items-center gap-3 text-left text-[15px]" data-test="today-bedside" @click="bedside = true">
          <font-awesome-icon icon="fa-solid fa-moon" class="text-xl text-[#F6CF57]" /><span class="flex-1 min-w-0"><b>床頭鐘</b><span class="opacity-85">，明天就出發，睡前看幾點出門</span></span><font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs opacity-85" />
        </button>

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
        <div v-if="previewIndex !== null && phase.phase !== 'during'" class="text-xs text-[#6E695F] flex items-center gap-2" :class="phoneDay ? '' : '-mt-2'">
          預覽模式：用現在的時間看 Day {{ dayIndex + 1 }}
          <button type="button" class="font-bold text-[#C99A12]" data-test="today-preview-exit" @click="previewIndex = null">結束預覽</button>
        </div>

        <!-- 日本的最後一天：退稅要在託運行李前辦 -->
        <button v-if="phoneDay && isLastDay && store.destination.id === 'jp'" type="button" class="w-full min-h-11 px-3.5 rounded-[14px] bg-[#1F5A3A] text-white flex items-center gap-2.5 text-left text-[15px]" data-test="today-refund-open" @click="refundOpen = true">
          <font-awesome-icon icon="fa-solid fa-receipt" /><b class="flex-1 min-w-0 truncate">託運行李前，先辦退稅{{ refundTotal.todo ? `（${refundTotal.todo} 張）` : '' }}</b><font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs" />
        </button>
        <section v-else-if="isLastDay && store.destination.id === 'jp'" class="rounded-[18px] bg-[#FFF6DC] border border-[#F1DDB0] px-4 py-3" data-test="today-tax-refund">
          <h2 class="font-black">託運行李前，先辦退稅</h2>
          <p class="mt-0.5 text-[14px] leading-relaxed text-[#55504A]">買的人自己帶護照去退稅機台，東西和收據先別放進託運行李。同一張收據少帶一樣，整張都不能退。</p>
          <p v-if="refundTotal.todo" class="mt-1 text-[15px] font-black" data-test="today-refund-todo">有 {{ refundTotal.todo }} 張收據要辦</p>
          <button type="button" class="mt-2 w-full h-12 rounded-2xl bg-[#1F5A3A] text-white font-black" data-test="today-refund-open" @click="refundOpen = true">{{ refundPeople.length ? '打開退稅清單' : '看怎麼辦' }}</button>
          <a :href="TAX_REFUND_URL" target="_blank" rel="noopener" class="min-h-11 -mb-2 inline-flex items-center gap-1.5 text-[13px] font-bold text-[#8A6A06]">看觀光廳說明（日文）<font-awesome-icon icon="fa-solid fa-arrow-up-right-from-square" class="text-[11px]" /></a>
        </section>

        <AlertCard :now="now" :today="dayIndex" :preview="phase.phase !== 'during'" :strip="phoneDay" />

        <PhoneToday v-if="phoneDay" :dayIndex="dayIndex" :day="activeDay" :isoDate="isoDate" :now="now" :events="sortedEvents" :nowNext="nowNext" :weather="weather" :stay="stay"
          :tomorrowFirst="tomorrowFirst" :stops="stops" :canCheckIn="canCheckIn" :demo="demo" :near="near" @arrive="arrive" @leave="leave" @undo="e => record(e.id!, null)" />

        <div :style="ord('tiles')">
          <TodayBento :lower="phoneDay" :dayIndex="dayIndex" :day="activeDay" :isoDate="isoDate" :now="now" :nowNext="nowNext" :weather="weather" :stay="stay"
            :tomorrowFirst="tomorrowFirst" :place="placeName" :spend="spend" :planned="planned" :money="money"
            :stops="stops" :canCheckIn="canCheckIn" :demo="demo" :near="near" @arrive="arrive" @leave="leave" @undo="e => record(e.id!, null)" />
        </div>

        <!-- 床頭鐘：睡前放在床頭 -->
        <button type="button" class="min-h-[52px] w-full px-4 rounded-[18px] bg-[#36416A] text-[#FFF6E2] flex items-center gap-3 text-left text-[15px]" :style="ord('bedside')" data-test="today-bedside" @click="bedside = true">
          <font-awesome-icon icon="fa-solid fa-moon" class="text-xl text-[#F6CF57]" /><span class="flex-1 min-w-0"><b>床頭鐘</b><span class="opacity-85">，睡前看明天幾點出門</span></span><font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs opacity-85" />
        </button>

        <!-- 約集合（有旅伴才有，約好了在最上面）、阿琵抽籤 -->
        <div class="grid gap-2" :class="canMeet && !activeMeet(now) ? 'grid-cols-2' : ''" :style="ord('tiles')">
          <button v-if="canMeet && !activeMeet(now)" type="button" class="min-h-[60px] px-3.5 py-2 rounded-[18px] bg-white border border-[#EDE6D3] flex items-center gap-3 text-left" data-test="today-meet" @click="openMeet(dayIndex)">
            <font-awesome-icon icon="fa-solid fa-flag" class="text-xl text-[#C8372F]" /><span class="min-w-0"><b class="block text-[15px]">約集合</b><span class="block text-[13px] text-[#6E695F]">分頭逛街時用</span></span>
          </button>
          <button type="button" class="min-h-[60px] px-3.5 py-2 rounded-[18px] bg-white border border-[#EDE6D3] flex items-center gap-3 text-left" data-test="today-lot" @click="openLots(dayIndex)">
            <font-awesome-icon icon="fa-solid fa-dice" class="text-xl text-[#8A5A2B]" /><span class="min-w-0"><b class="block text-[15px]">阿琵抽籤</b><span class="block text-[13px] text-[#6E695F]">不知道吃什麼</span></span>
          </button>
        </div>

        <!-- 記過的卡片在最上面（ParkedCards） -->
        <button type="button" class="min-h-[52px] px-4 rounded-[18px] bg-white border border-[#EDE6D3] flex items-center gap-3 text-left text-[15px]" :style="ord('tiles')" data-test="today-park" @click="parkSheet.open = true">
          <font-awesome-icon icon="fa-solid fa-square-parking" class="text-xl text-[#2F5D73]" /><span class="flex-1 min-w-0"><b>東西放哪</b><span class="text-[#6E695F]">，停好車、放好行李按一下</span></span><font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs text-[#6E695F]" />
        </button>

        <RainCard v-if="phase.phase === 'during' && previewIndex === null" :style="ord('rain')" :now="now" />

        <div :class="phoneDay ? 'contents' : 'grid gap-4 md:grid-cols-2 items-start'">
        <div :class="phoneDay ? 'contents' : 'flex flex-col gap-4 min-w-0'">
        <!-- 今天的行程 -->
        <section class="rounded-[22px] bg-white border border-[#EDE6D3] px-4 py-3" data-test="today-timeline" :style="ord('timeline')">
          <div class="flex items-baseline gap-2" :data-test="phoneDay ? undefined : 'today-progress'">
            <h2 class="flex-1 font-black">{{ phoneDay ? `走過的 ${walked.length} 站` : '今天的行程' }}</h2>
            <span v-if="progress.total && !phoneDay" class="text-[13px] text-[#6E695F] tabular-nums">走完 {{ progress.done }} / {{ progress.total }} 站</span>
          </div>
          <div v-if="progress.total && !phoneDay" class="mt-1.5 h-1.5 rounded-full bg-[#F1EDE2] overflow-hidden">
            <div class="h-full rounded-full bg-[#E6B422] transition-all duration-700" :style="{ width: progress.pct + '%' }"></div>
          </div>
          <ol class="mt-1">
            <li v-for="e in phoneDay ? walked : sortedEvents" :key="e.id || e.title + e.time" class="flex items-center gap-3 min-h-11 py-1.5 border-b border-[#F4F0E4] last:border-0" :class="statusOf(e) === 'done' ? 'text-[#7A7568]' : ''">
              <span class="w-12 text-sm tabular-nums font-bold shrink-0">{{ e.time }}</span>
              <span class="flex-1 min-w-0 truncate text-[15px]" :class="statusOf(e) === 'done' ? 'line-through' : statusOf(e) === 'later' ? '' : 'font-bold'">{{ e.title }}</span>
              <button v-if="ticketsOf(e.id).length" type="button" class="shrink-0 w-11 h-11 -my-1.5 rounded-full text-[#8A6A06]" :aria-label="`出示${e.title}的票券`" data-test="today-row-ticket" @click="openTickets(e)"><font-awesome-icon icon="fa-solid fa-qrcode" /></button>
              <span v-if="recOf(e)" class="text-[13px] shrink-0 text-right tabular-nums" data-test="today-actual">
                <template v-if="recOf(e)!.s === 'skipped'">沒去</template>
                <template v-else>{{ recOf(e)!.a ? `${recOf(e)!.a} 到` : '去了' }}<b v-if="lateOf(e) !== null" class="ml-1.5" :class="lateOf(e)! > ON_TIME ? 'text-[#B5473A]' : 'text-[#2F6B33]'">{{ lateText(lateOf(e)!) }}</b></template>
              </span>
              <span v-else-if="statusOf(e) === 'now'" class="text-[13px] font-bold text-emerald-700 shrink-0">進行中</span>
              <span v-else-if="statusOf(e) === 'next'" class="text-[13px] font-bold text-[#8A6A06] shrink-0">下一站</span>
            </li>
          </ol>
          <div v-if="!sortedEvents.length" class="py-3 text-sm text-[#6E695F]">今天沒有排行程</div>
          <!-- 忘記按、記錯、沒去：都在這裡補 -->
          <div v-if="canCheckIn || phase.phase === 'after'" class="pt-2 pb-1 flex flex-col gap-1">
            <button type="button" class="h-11 rounded-[14px] text-sm font-bold" :class="missed ? 'bg-[#2E2C29] text-white' : 'bg-[#F3ECDA]'" data-test="today-actual-edit" @click="actualOpen = true">
              <font-awesome-icon icon="fa-solid fa-pen" class="mr-1.5 text-xs" />{{ missed ? `有 ${missed} 站還沒記，補一下` : '補記、改時間、沒去' }}
            </button>
            <button v-if="phase.phase === 'during' && nearSupported" type="button" role="switch" :aria-checked="nearOn" class="min-h-11 py-1 flex items-center gap-3 text-left" data-test="today-near" @click="setNear(!nearOn)">
              <span class="flex-1 min-w-0"><span class="block text-sm font-bold">走到附近時，提醒我按「到了」</span><span class="block text-[12px] text-[#6E695F]">只在看著這頁時用到位置，不會存也不會上傳</span></span>
              <span class="shrink-0 w-11 h-6 rounded-full p-0.5 transition-colors" :class="nearOn ? 'bg-[#2F6B33]' : 'bg-[#CFC6AF]'"><span class="block w-5 h-5 rounded-full bg-white transition-transform" :class="nearOn ? 'translate-x-5' : ''"></span></span>
            </button>
          </div>
        </section>

        <!-- 計畫有變：AI 現場重排今天剩下的 -->
        <section v-if="aiAvailable && store.canEditTrip && remainingCount" class="rounded-[22px] bg-white border border-[#EDE6D3] px-4 py-3" data-test="today-replan" :style="ord('replan')">
          <div class="flex items-baseline gap-2 mb-2">
            <h2 class="flex-1 font-black">計畫有變？<span class="font-normal text-[13px] text-[#6E695F]">AI 重排剩下的 {{ remainingCount }} 站</span></h2>
            <button v-if="lastReplan && lastReplan.dayIndex === dayIndex" type="button" class="text-[13px] font-bold text-[#8A6A06]" data-test="today-replan-undo" @click="undoReplan">復原剛剛的重排</button>
          </div>
          <div class="flex gap-2 flex-wrap">
            <button v-for="r in REPLAN_REASONS" :key="r.id" type="button"
              class="h-11 px-3.5 rounded-[14px] bg-[#F3ECDA] text-sm font-bold flex items-center gap-1.5"
              :data-test="`today-replan-${r.id}`" @click="openReplan(r.id)">
              <font-awesome-icon :icon="r.icon" class="text-[#8A6A06]" />{{ r.label }}
            </button>
          </div>
        </section>
        </div>

        <div :class="phoneDay ? 'contents' : 'flex flex-col gap-4 min-w-0'">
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
            <div class="text-xs text-[#8A6A1E]">記下來，回國後在旅行手札和旅程回顧裡都看得到</div>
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
        <section v-if="showDiary" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-4" data-test="today-diary" :style="ord('diary')">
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
              <a v-for="p in e.photos" :key="p.url" :href="photoUrl(p.url)" target="_blank" rel="noopener" class="aspect-square rounded-lg overflow-hidden bg-black/5">
                <img :src="p.url" alt="日記照片" class="w-full h-full object-cover" loading="lazy" />
              </a>
            </div>
          </div>
        </section>

        <!-- 明天預告 -->
        <section v-if="tomorrow" class="rounded-[18px] bg-white border border-[#EDE6D3] px-4 py-4" data-test="today-tomorrow" :style="ord('tomorrow')">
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
        <RouterLink v-if="isLastDay && showRecap" to="/recap" class="rounded-[18px] bg-[#2E2C29] text-white px-4 py-4 flex items-center gap-3" data-test="today-recap-peek" :style="ord('peek')">
          <font-awesome-icon icon="fa-solid fa-images" class="text-xl text-[#E6B422]" />
          <span class="flex-1 min-w-0">
            <span class="block font-bold">最後一晚了，先偷看回顧</span>
            <span class="block text-[12px] text-[#BDB8AD]">足跡、每天的亮點、花費、愛店與雷點都整理好了</span>
          </span>
          <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs text-[#BDB8AD]" />
        </RouterLink>
        </div>
        </div>
      </template>
    </div>

    <BedsideClock v-if="bedside" :dayIndex="dayIndex" @close="bedside = false" />
    <ActualDaySheet v-if="activeDay" :isOpen="actualOpen" :day="activeDay" :date="isoDate" :stops="stops" :demo="demo" @close="actualOpen = false" @set="record" />
    <DiaryModal v-if="activeDay" :isOpen="diaryOpen" :dayIndex="dayIndex" :date="isoDate" @close="diaryOpen = false" />
    <TripSwitcherModal :isOpen="tripsOpen" @close="tripsOpen = false" />
    <RefundSheet :isOpen="refundOpen" @close="refundOpen = false" />
    <ReplanModal v-if="activeDay" :isOpen="replanOpen" :dayIndex="dayIndex" :nowMin="nowMinutes(now)" :weather="weatherText" :stay="stay"
      :initialReason="replanReason" @close="replanOpen = false" @applied="lastReplan = $event" />
  </div>
</template>

<script setup lang="ts">
import { archiveLater, canArchive, openArchive, REMIND_AFTER_DAYS, skipArchiveReminder } from '../services/archive'
import { photoUrl } from '../utils/discounts'
import { openTickets } from '../composables/useTickets'
import { ticketsOf } from '../services/tickets'
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useTripStore } from '../stores/trip.ts'
import type { Event } from '../stores/types'
import DiaryModal from '../components/DiaryModal.vue'
import { diary, diaryName, entriesOn, MOODS, myEntry, streak, type DiaryEntry } from '../services/diary'
import ReplanModal from '../components/ReplanModal.vue'
import JournalCard from '../components/journal/JournalCard.vue'
import ActualDaySheet from '../components/actual/ActualDaySheet.vue'
import { actual, setStop } from '../services/actual'
import { hm, lateText, liveNowNext, minutesLate, ON_TIME, recorded, type ActualStop, type ActualStops } from '../utils/actual'
import { useNearStop } from '../composables/useNearStop'
import { useNotificationStore } from '../stores/notification'
import { useTripListStore } from '../stores/tripList'
import TodayBento from '../components/today/TodayBento.vue'
import AlertCard from '../components/alerts/AlertCard.vue'
import ParkedCards from '../components/parked/ParkedCards.vue'
import MeetCard from '../components/meet/MeetCard.vue'
import SecretStrip from '../components/secret/SecretStrip.vue'
import { secret, secretArrived, secretOn } from '../services/secret'
import { activeMeet, canMeet, openMeet } from '../services/meet'
import { openLots } from '../composables/useLots'
import { parkSheet } from '../services/parked'
import RainCard from '../components/rain/RainCard.vue'
import { REPLAN_REASONS, remainingEvents, type ReplanReason } from '../services/replan'
import {
  dayIsoDate, nowMinutes, plannedSpend, spendOn, tomorrowSummary, tonightStay, tripPhase
} from '../utils/today'
import { useDayWeather, weatherLine } from '../composables/useDayWeather'
import { useLayoutMode } from '../composables/useLayoutMode'
import { openFind, useOwnHeader } from '../composables/usePhone'
import { demoStops, setDemoStop } from '../composables/useTripNow'
import PhoneToday from '../components/phone/PhoneToday.vue'
import TripSwitcherModal from '../components/TripSwitcherModal.vue'
import { dateText } from '../utils/dayLabel'
import { expensesInCurrency } from '../utils/settlementUtil'
import { COUNTDOWN_TASKS, TAX_REFUND_URL, tasksFor } from '../data/countdownTasks'
import RefundSheet from '../components/refund/RefundSheet.vue'
import { useRefunds } from '../components/refund/useRefunds'
import { listBookings, shortDate } from '../utils/booking'
import { useAiAvailable } from '../composables/useAiAvailable'
import { passportEntries } from '../services/passport'
import { onThisDay, passportTotals } from '../utils/passport'
import { localIsoDate } from '../utils/today'
import SuitcaseScene from '../components/mascot/SuitcaseScene.vue'

// 按了才下載，字型和房間的圖不小
const BedsideClock = defineAsyncComponent(() => import('../components/bedside/BedsideClock.vue'))
const bedside = ref(false)
const route = useRoute(), router = useRouter()
// 「找東西」帶 ?bedside=1 過來：旅途中和出發前一天直接打開
watch(() => route?.query.bedside, v => {
  if (!v) return
  void router.replace({ query: {} })
  const p = tripPhase(store.startDate, store.days.length, new Date())
  if (p.phase === 'during' || (p.phase === 'before' && p.daysUntil === 1)) bedside.value = true
}, { immediate: true })

const store = useTripStore()
const aiAvailable = useAiAvailable()

// 每 30 秒更新一次現在時間（倒數會跟著變）
const now = ref(new Date())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => { now.value = new Date() }, 30_000) })
onUnmounted(() => clearInterval(timer))

const phase = computed(() => tripPhase(store.startDate, store.days.length, now.value))

// 封存：結束後隨時可以按，滿一週問一次
const tripMeta = computed(() => useTripListStore().trips.find(t => t.id === store.id))
const askArchive = computed(() => phase.value.phase === 'after' && phase.value.daysSince >= REMIND_AFTER_DAYS && !store.isArchived
  && canArchive(tripMeta.value) && !archiveLater.ids.includes(store.id))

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
/** 手機、旅途中（或預覽某一天）：換成一站一張的版面，頁首也自己放 */
const { isPhone } = useLayoutMode()
const phoneDay = computed(() => isPhone.value && !!activeDay.value)
useOwnHeader(phoneDay)
// 預覽的按鈕在很下面，換成大卡片後回到最上面
const page = ref<HTMLElement | null>(null)
watch([phoneDay, dayIndex], () => { if (phoneDay.value && page.value) page.value.scrollTop = 0 }, { flush: 'post' })
const tripsOpen = ref(false)
const isoDate = computed(() => dayIndex.value >= 0 ? dayIsoDate(store.startDate, dayIndex.value) : '')

const placeName = computed(() => store.destination.city || store.destination.country)
const startLabel = computed(() => store.days[0]?.dateStr || store.startDate)
const heading = computed(() => {
  if (!activeDay.value) return '今天'
  const h = now.value.getHours(), hello = h < 11 ? '早安' : h < 17 ? '午安' : '晚安'
  const left = progress.value.total - progress.value.done
  if (!progress.value.total) return `${hello}，今天自由行`
  return left > 0 ? `${hello}，還有 ${left} 站要去` : `${hello}，今天走完了`
})

const sortedEvents = computed(() => [...(activeDay.value?.events || [])].sort((a, b) => a.time.localeCompare(b.time)))

// ---- 實際旅程：到了、走了、沒去 ----
const tripList = useTripListStore()
/** 預覽和範例行程：按了只是試試看，不存 */
const demo = computed(() => phase.value.phase === 'before' || (phase.value.phase === 'during' && tripList.isPristineExample(tripList.activeTripId)))
watch(previewIndex, () => { demoStops.value = {} })
const stops = computed<ActualStops>(() => (demo.value ? demoStops.value : actual.tripId === store.id ? actual.stops : {}))
const canCheckIn = computed(() => !!activeDay.value && phase.value.phase !== 'after')
const record = (id: string, stop: Omit<ActualStop, 'at'> | null) => {
  if (demo.value) setDemoStop(id, stop)
  else if (!setStop(id, stop)) useNotificationStore().add('這台裝置的空間不夠，紀錄沒有存起來', 'error')
}
const recOf = (e: Event) => { const r = e.id ? stops.value[e.id] : undefined; return recorded(r) ? r : null }
const lateOf = (e: Event) => { const r = recOf(e), plan = r?.p || e.time; return r?.a && plan ? minutesLate(plan, r.a) : null }
const arrive = (e: Event, a: string) => {
  record(e.id!, { s: 'visited', by: 'checkin', d: isoDate.value, p: recOf(e)?.p || e.time, t: e.title, c: e.category, a })
  // 祕密行動：到了就拆信封
  if (!demo.value || secret.kind === 'demo') void secretArrived(e.id!, dayIndex.value, now.value).catch(err => useNotificationStore().add(`祕密行動的信沒有打開：${(err as Error).message}`, 'error', 6000))
}
const leave = (e: Event) => { const r = recOf(e); if (r) { const { at: _at, ...rest } = r; record(e.id!, { ...rest, l: hm(now.value) }) } }
const actualOpen = ref(false)
watch(dayIndex, () => { actualOpen.value = false })

const nowNext = computed(() => liveNowNext(activeDay.value?.events || [], nowMinutes(now.value), stops.value))
/** 晚上或走完時，還有幾站沒記（完全沒用過「到了」的人不催） */
const missed = computed(() => {
  const past = sortedEvents.value.filter(e => e.id && !recOf(e) && statusOf(e) === 'done').length
  return past && sortedEvents.value.some(recOf) && (now.value.getHours() >= 19 || nowNext.value.finished) ? past : 0
})
const { on: nearOn, near, supported: nearSupported, set: setNear } = useNearStop(computed(() => nowNext.value.next), computed(() => phase.value.phase === 'during' && !!activeDay.value),
  () => useNotificationStore().add('沒有位置權限，先關掉了。到瀏覽器設定允許位置後再打開', 'error'))

const statusOf = (e: Event) => {
  if (recOf(e) && e !== nowNext.value.current) return 'done'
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

const progress = computed(() => {
  const total = sortedEvents.value.length
  const done = sortedEvents.value.filter(e => statusOf(e) === 'done').length
  return { done, total, pct: total ? Math.round(done / total * 100) : 0 }
})

const walked = computed(() => sortedEvents.value.filter(e => statusOf(e) === 'done' || recOf(e)))

const refundOpen = ref(false)
const { people: refundPeople, total: refundTotal } = useRefunds()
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

const weather = useDayWeather(sortedEvents, stay, isoDate)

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
const weatherText = computed(() => weatherLine(weather.value))

// 手機：下面每一塊的順序。白天先看記帳和重排，晚上先寫日記
type Block = 'rain' | 'tiles' | 'replan' | 'timeline' | 'tomorrow' | 'fav' | 'diary' | 'peek' | 'bedside'
const order = computed<Block[]>(() => {
  if (isLastDay.value) return ['rain', 'tiles', 'peek', 'replan', 'timeline', 'fav', 'diary', 'bedside']
  const night = now.value.getHours() >= 17 || (!nowNext.value.next && !nowNext.value.current)
  return night ? ['fav', 'diary', 'tomorrow', 'bedside', 'rain', 'tiles', 'timeline', 'replan'] : ['rain', 'tiles', 'replan', 'timeline', 'tomorrow', 'fav', 'diary', 'bedside']
})
const ord = (b: Block) => phoneDay.value ? { order: order.value.indexOf(b) + 1 } : undefined
</script>
