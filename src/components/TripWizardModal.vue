<template>
  <!-- AI 開新行程精靈：問 4 題 → 每日草稿＋攻略卡 → 逐天採用／換一個
       fill 模式（行程頁空白的天按「用 AI 生成行程」）：同一套流程，但補進目前的行程，已經排好的天不動 -->
  <transition name="slide-up">
    <div v-if="isOpen" class="fixed inset-0 flex items-end sm:items-center justify-center" :style="{ zIndex }" data-test="trip-wizard">
      <div class="absolute inset-0 bg-black/40" @click="requestClose"></div>
      <div class="relative w-full sm:max-w-xl max-h-[94dvh] bg-[#FDFCF6] text-[#33312D] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <header class="px-5 pt-5 pb-3 flex items-center gap-3 shrink-0">
          <button v-if="step > 0 && step < RESULT" type="button" class="w-9 h-9 -ml-2 rounded-full text-gray-500" aria-label="上一步" @click="step--">
            <font-awesome-icon icon="fa-solid fa-chevron-left" />
          </button>
          <span v-else class="w-9 h-9 rounded-full bg-[#2E2C29] text-[#F3D06B] flex items-center justify-center"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" /></span>
          <div class="flex-1 min-w-0">
            <h3 class="text-lg font-black leading-tight">{{ fill ? 'AI 補排空白的天' : 'AI 幫我排行程' }}</h3>
            <p class="text-xs text-[#8A8478]">{{ step < QUESTIONS ? `第 ${step + 1} / ${QUESTIONS} 題` : step === FOLLOW ? '第二輪：再多回答幾題（選填）' : (outline ? outline.summary : '排行程中…') }}</p>
          </div>
          <button type="button" class="w-9 h-9 rounded-full text-gray-400 hover:text-gray-600" aria-label="關閉" @click="requestClose"><font-awesome-icon icon="fa-solid fa-times" /></button>
        </header>
        <div v-if="step < QUESTIONS" class="px-5 shrink-0">
          <div class="h-1.5 rounded-full bg-[#F1ECDD] overflow-hidden"><div class="h-full bg-[#E6B422] transition-all" :style="{ width: `${(step + 1) * (100 / QUESTIONS)}%` }"></div></div>
        </div>

        <div class="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4 [&>*]:shrink-0">
          <div v-if="!aiAvailable" class="rounded-xl bg-[#FFF6DB] text-[#7A5B00] text-sm px-4 py-3 flex flex-col gap-2" data-test="wizard-no-ai">
            <span>要先開通 AI 才能用：在「設定 → AI 助手」輸入邀請碼，或填自己的 Gemini API Key。</span>
            <button type="button" class="self-start font-bold underline" @click="openAiSettings">前往設定</button>
          </div>

          <div v-if="resumable && step === 0" class="rounded-2xl bg-[#FFF6DB] border border-[#F3D06B] px-4 py-3 flex flex-col gap-2" data-test="wizard-resume">
            <span class="text-sm font-bold"><font-awesome-icon icon="fa-solid fa-clock-rotate-left" class="mr-1.5 text-[#C99A12]" />上次排到一半</span>
            <span class="text-sm text-[#55504A]">{{ resumeSummary }}</span>
            <div class="flex gap-2">
              <button type="button" class="flex-1 h-10 rounded-xl bg-[#2E2C29] text-white text-sm font-bold" data-test="wizard-resume-go" @click="resume">接著排</button>
              <button type="button" class="flex-1 h-10 rounded-xl border border-[#EDE6D3] bg-white text-sm font-bold" data-test="wizard-resume-discard" @click="discardDraft">重新開始</button>
            </div>
          </div>

          <!-- 1. 去哪、什麼時候 -->
          <template v-if="step === 0">
            <div v-if="fill" class="rounded-2xl bg-white border border-[#EDE6D3] px-4 py-3 text-sm flex flex-col gap-1" data-test="wizard-fill-info">
              <template v-if="planIdx.length">
                <span class="font-bold"><font-awesome-icon icon="fa-solid fa-calendar-plus" class="mr-1.5 text-[#C99A12]" />會補排 {{ planIdx.length }} 天：{{ dayList(planIdx) }}</span>
                <span v-if="keptIdx.length" class="text-[#6E695F]">{{ dayList(keptIdx) }} 已經排好，不會動，AI 會避開那幾天去過的地方。</span>
              </template>
              <span v-else class="font-bold text-[#B4533A]" data-test="wizard-fill-none">每一天都排好了，沒有空白的天可以補。</span>
            </div>
            <h4 class="text-xl font-black">去哪裡玩？</h4>
            <div class="flex flex-wrap gap-2">
              <button v-for="p in DESTINATION_PRESETS" :key="p.id" type="button"
                class="px-3 h-9 rounded-full text-sm font-bold border"
                :class="form.destId === p.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
                :data-test="`wizard-dest-${p.id}`"
                @click="pickDest(p.id)">{{ p.country }}</button>
              <button type="button" class="px-3 h-9 rounded-full text-sm font-bold border"
                :class="form.destId === 'custom' ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
                @click="pickDest('custom')">其他</button>
            </div>
            <input v-if="form.destId === 'custom'" v-model="form.country" type="text" placeholder="國家，例如 土耳其"
              class="h-11 px-3 rounded-xl border border-[#EDE6D3] bg-white" @change="resetCarry" />
            <!-- 經驗回流：同一個國家上次沒去成的想去 -->
            <section v-if="carryList.length" class="rounded-2xl bg-[#FFF6DB] border border-[#F3D06B] px-4 py-3 flex flex-col gap-2" data-test="wizard-carry">
              <div>
                <p class="font-bold text-sm">上次沒去成的 {{ carryList.length }} 個地方，要帶進來嗎？</p>
                <p class="text-xs text-[#6E695F] mt-0.5">勾選的會變成新行程的「想去」攻略，AI 也會優先排。都不勾就不帶。</p>
              </div>
              <label v-for="w in carryShown" :key="w.key" class="flex items-center gap-2.5 rounded-xl bg-white/80 px-3 py-2" :data-test="`wizard-carry-${w.key}`">
                <input type="checkbox" class="w-4 h-4 accent-[#E6B422] shrink-0" :checked="form.carryPicked.includes(w.key)" @change="toggleCarry(w.key)" />
                <span class="flex-1 min-w-0">
                  <span class="block text-sm font-bold truncate">{{ w.name }}<span v-if="w.must" class="ml-1.5 text-[10px] font-bold text-[#8A6A06] bg-[#FBE7A6] rounded px-1 py-px align-middle">一定要</span></span>
                  <span class="block text-[11px] text-[#8A8478] truncate">{{ w.fromTitle }}・{{ w.fromStart.slice(0, 7).replace('-', '/') }}</span>
                </span>
              </label>
              <div class="flex items-center gap-3 text-xs font-bold">
                <button v-if="carryList.length > CARRY_PREVIEW" type="button" class="text-[#8A6A06]" @click="carryAll = !carryAll">{{ carryAll ? '收起' : `顯示全部 ${carryList.length} 個` }}</button>
                <span class="flex-1"></span>
                <button type="button" class="text-[#6E695F]" data-test="wizard-carry-all" @click="form.carryPicked = carryList.map(w => w.key)">全選</button>
                <button type="button" class="text-[#6E695F]" data-test="wizard-carry-none" @click="form.carryPicked = []">都不要</button>
              </div>
            </section>
            <label class="flex flex-col gap-1">
              <span class="text-sm font-bold">城市或區域</span>
              <input v-model="form.city" type="text" placeholder="例如 九州（福岡、由布院）" data-test="wizard-city"
                class="h-11 px-3 rounded-xl border border-[#EDE6D3] bg-white" />
            </label>
            <div class="grid grid-cols-2 gap-3">
              <label class="flex flex-col gap-1">
                <span class="text-sm font-bold">出發日</span>
                <input v-model="form.startDate" type="date" data-test="wizard-start" :disabled="datesLocked" class="h-11 px-3 rounded-xl border border-[#EDE6D3] bg-white disabled:bg-[#F6F3EA] disabled:text-[#8A8478]" />
              </label>
              <div class="flex flex-col gap-1">
                <span class="text-sm font-bold">幾天</span>
                <div class="h-11 flex items-center rounded-xl border border-[#EDE6D3] bg-white">
                  <button type="button" class="w-11 h-full text-lg disabled:opacity-30" aria-label="少一天" :disabled="datesLocked" @click="form.days = Math.max(1, form.days - 1)">−</button>
                  <span class="flex-1 text-center font-bold tabular-nums" data-test="wizard-days">{{ form.days }} 天</span>
                  <button type="button" class="w-11 h-full text-lg disabled:opacity-30" aria-label="多一天" :disabled="datesLocked" @click="form.days = Math.min(MAX_DAYS, form.days + 1)">+</button>
                </div>
              </div>
            </div>
            <p v-if="datesLocked" class="text-xs text-[#8A8478] -mt-2">日期和天數照目前的行程；要改請到行程設定。</p>
          </template>

          <!-- 2. 已經訂好的（選填）：航班、住宿當固定點 -->
          <template v-else-if="step === 1">
            <h4 class="text-xl font-black">已經訂好什麼了嗎？</h4>
            <p class="text-sm text-[#6E695F] -mt-2">選填。填了機票和飯店，AI 會照著抵達、起飛時間排第一天和最後一天，每晚從住的地方出發、回來。</p>
            <p v-if="fill && prefilledBooked" class="text-xs text-[#4F6234] -mt-2" data-test="wizard-fill-booked">已經從目前行程帶入航班和住宿，可以再改。</p>

            <div class="rounded-2xl bg-white border border-[#EDE6D3] p-3 flex flex-col gap-2" data-test="wizard-paste">
              <span class="text-sm font-bold"><font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="mr-1.5 text-[#C99A12]" />貼上訂單，AI 幫你填</span>
              <textarea v-model="pasteText" rows="3" placeholder="把機票、訂房確認信的文字貼在這裡" class="px-3 py-2 rounded-xl border border-[#EDE6D3] bg-[#FDFCF6] text-sm" data-test="wizard-paste-text"></textarea>
              <div class="flex gap-2">
                <button type="button" class="flex-1 h-10 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-40" :disabled="!aiAvailable || parsing || !pasteText.trim()" data-test="wizard-paste-read" @click="readBooking()">
                  <font-awesome-icon v-if="parsing" icon="fa-solid fa-spinner" spin class="mr-1" />讀取文字
                </button>
                <label class="flex-1 h-10 rounded-xl border border-[#EDE6D3] text-sm font-bold flex items-center justify-center cursor-pointer" :class="!aiAvailable || parsing ? 'opacity-40 pointer-events-none' : ''">
                  <font-awesome-icon icon="fa-solid fa-image" class="mr-1.5" />上傳截圖
                  <input type="file" accept="image/*" class="hidden" data-test="wizard-paste-file" @change="onBookingImage" />
                </label>
              </div>
              <button v-if="!fill" type="button" class="h-10 rounded-xl border border-[#EDE6D3] text-sm font-bold flex items-center justify-center" :disabled="parsing" data-test="wizard-order-import" @click="openOrderImportFor({ take: takeOrders, country: form.destId })">
                <font-awesome-icon icon="fa-solid fa-file-import" class="mr-1.5" />匯入 PDF 或行事曆檔
              </button>
              <p v-if="parseMsg" class="text-xs" :class="parseError ? 'text-red-600' : 'text-[#4F6234]'" data-test="wizard-paste-msg">{{ parseMsg }}</p>
            </div>

            <div v-for="k in (['outbound', 'inbound'] as const)" :key="k" class="rounded-2xl bg-white border border-[#EDE6D3] p-3 flex flex-col gap-2" :data-test="`wizard-flight-${k}`">
              <div class="flex items-center gap-2">
                <span class="flex-1 text-sm font-bold"><font-awesome-icon icon="fa-solid fa-plane" class="mr-1.5 text-[#C99A12]" :class="k === 'inbound' ? 'rotate-180' : ''" />{{ k === 'outbound' ? '去程航班' : '回程航班' }}</span>
                <button v-if="!form.booked[k]" type="button" class="text-sm font-bold text-[#C99A12]" :data-test="`wizard-add-${k}`" @click="addFlight(k)">＋ 填寫</button>
                <button v-else type="button" class="text-xs text-[#8A8478]" @click="form.booked[k] = null">移除</button>
              </div>
              <template v-if="form.booked[k]">
                <div class="grid grid-cols-3 gap-2">
                  <input v-model="form.booked[k]!.flightNo" placeholder="航班 IT720" class="h-10 px-2 rounded-lg border border-[#EDE6D3] text-sm uppercase" />
                  <input v-model="form.booked[k]!.from" placeholder="出發 TPE" class="h-10 px-2 rounded-lg border border-[#EDE6D3] text-sm uppercase" />
                  <input v-model="form.booked[k]!.to" placeholder="抵達 FUK" class="h-10 px-2 rounded-lg border border-[#EDE6D3] text-sm uppercase" />
                </div>
                <div class="grid grid-cols-3 gap-2 text-xs text-[#8A8478]">
                  <label class="flex flex-col gap-0.5">日期<input v-model="form.booked[k]!.date" type="date" class="h-10 px-1 rounded-lg border border-[#EDE6D3] text-sm text-[#33312D]" /></label>
                  <label class="flex flex-col gap-0.5">起飛<input v-model="form.booked[k]!.dep" type="time" class="h-10 px-1 rounded-lg border border-[#EDE6D3] text-sm text-[#33312D]" :data-test="`wizard-${k}-dep`" /></label>
                  <label class="flex flex-col gap-0.5">抵達<input v-model="form.booked[k]!.arr" type="time" class="h-10 px-1 rounded-lg border border-[#EDE6D3] text-sm text-[#33312D]" :data-test="`wizard-${k}-arr`" /></label>
                </div>
              </template>
            </div>

            <div class="rounded-2xl bg-white border border-[#EDE6D3] p-3 flex flex-col gap-2" data-test="wizard-stays">
              <div class="flex items-center gap-2">
                <span class="flex-1 text-sm font-bold"><font-awesome-icon icon="fa-solid fa-bed" class="mr-1.5 text-[#C99A12]" />住宿</span>
                <button type="button" class="text-sm font-bold text-[#C99A12]" data-test="wizard-add-stay" @click="addStay">＋ 加一間</button>
              </div>
              <div v-for="(st, si) in form.booked.stays" :key="si" class="rounded-xl bg-[#FDFCF6] border border-[#F1ECDD] p-2 flex flex-col gap-2">
                <div class="flex gap-2">
                  <input v-model="st.name" placeholder="飯店名稱" class="flex-1 min-w-0 h-10 px-2 rounded-lg border border-[#EDE6D3] text-sm" :data-test="`wizard-stay-name-${si}`" />
                  <button type="button" class="w-9 text-[#8A8478]" aria-label="移除這間" @click="form.booked.stays.splice(si, 1)"><font-awesome-icon icon="fa-solid fa-xmark" /></button>
                </div>
                <div class="grid grid-cols-2 gap-2 text-xs text-[#8A8478]">
                  <label class="flex flex-col gap-0.5">入住<input v-model="st.checkIn" type="date" class="h-10 px-1 rounded-lg border border-[#EDE6D3] text-sm text-[#33312D]" /></label>
                  <label class="flex flex-col gap-0.5">退房<input v-model="st.checkOut" type="date" class="h-10 px-1 rounded-lg border border-[#EDE6D3] text-sm text-[#33312D]" /></label>
                </div>
                <input v-model="st.address" placeholder="地址或附近車站（選填）" class="h-10 px-2 rounded-lg border border-[#EDE6D3] text-sm" />
                <p v-if="st.name && !stayFilled(st)" class="text-xs text-[#B4533A]">退房日要晚於入住日</p>
              </div>
              <p v-if="uncoveredNights.length && form.booked.stays.length" class="text-xs text-[#8A8478]">{{ uncoveredNights.join('、') }} 晚上還沒填住宿，AI 會建議住哪一區。</p>
            </div>

            <label class="flex flex-col gap-1">
              <span class="text-sm font-bold">其他已訂（選填）</span>
              <textarea v-model="form.booked.other" rows="2" placeholder="例如：JR 九州 3 日券 1/5 起、1/6 18:00 訂了牛腸鍋" class="px-3 py-2 rounded-xl border border-[#EDE6D3] bg-white text-sm" data-test="wizard-booked-other"></textarea>
            </label>
            <p v-if="flightDateWarning" class="text-xs text-[#B4533A]" data-test="wizard-flight-warning"><font-awesome-icon icon="fa-solid fa-triangle-exclamation" class="mr-1" />{{ flightDateWarning }}</p>
          </template>

          <!-- 2. 跟誰 -->
          <template v-else-if="step === 2">
            <h4 class="text-xl font-black">跟誰去？</h4>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button v-for="c in COMPANIONS" :key="c.id" type="button"
                class="h-20 rounded-2xl border flex flex-col items-center justify-center gap-1.5 font-bold"
                :class="form.companion === c.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
                :data-test="`wizard-companion-${c.id}`"
                @click="pickCompanion(c.id)">
                <font-awesome-icon :icon="c.icon" class="text-lg" :class="form.companion === c.id ? 'text-[#F3D06B]' : 'text-[#C99A12]'" />{{ c.label }}
              </button>
            </div>
            <div v-if="form.companion !== 'solo'" class="flex items-center justify-between rounded-xl bg-white border border-[#EDE6D3] px-4 h-12">
              <span class="text-sm font-bold">一共幾個人（含自己）</span>
              <div class="flex items-center gap-1">
                <button type="button" class="w-9 h-9 text-lg" aria-label="少一人" @click="form.people = Math.max(2, form.people - 1)">−</button>
                <span class="w-8 text-center font-bold tabular-nums">{{ form.people }}</span>
                <button type="button" class="w-9 h-9 text-lg" aria-label="多一人" @click="form.people = Math.min(10, form.people + 1)">+</button>
              </div>
            </div>
          </template>

          <!-- 3. 喜歡什麼 -->
          <template v-else-if="step === 3">
            <h4 class="text-xl font-black">喜歡什麼？</h4>
            <p class="text-sm text-[#6E695F] -mt-2">可以複選</p>
            <div class="flex flex-wrap gap-2">
              <button v-for="t in INTERESTS" :key="t" type="button" class="px-3 h-9 rounded-full text-sm font-bold border"
                :class="form.interests.includes(t) ? 'bg-[#E6B422] text-[#2E2C29] border-[#E6B422]' : 'bg-white border-[#EDE6D3]'"
                @click="toggleInterest(t)">{{ t }}</button>
            </div>
            <label class="flex flex-col gap-1">
              <span class="text-sm font-bold">還有什麼要注意？（選填）</span>
              <textarea v-model="form.note" rows="3" placeholder="例如：住博多站附近、第 3 天要自駕、不吃生食、一定要去太宰府"
                class="px-3 py-2 rounded-xl border border-[#EDE6D3] bg-white text-sm" data-test="wizard-note"></textarea>
            </label>
            <label v-if="historyTrips" class="flex items-start gap-2.5 rounded-xl border border-[#EDE6D3] bg-white px-3 py-2.5" data-test="wizard-use-history">
              <input v-model="form.useHistory" type="checkbox" class="mt-0.5 w-4 h-4 accent-[#E6B422] shrink-0" />
              <span>
                <span class="block text-sm font-bold">參考我過去的旅行（{{ historyTrips }} 趟）</span>
                <span class="block text-xs text-[#6E695F] mt-0.5">AI 會參考你按讚、踩雷的地方和平常的步調。想排得跟以前不一樣就取消。</span>
              </span>
            </label>
          </template>

          <!-- 4. 步調 -->
          <template v-else-if="step === 4">
            <h4 class="text-xl font-black">想要什麼步調？</h4>
            <button v-for="p in PACES" :key="p.id" type="button" class="rounded-2xl border px-4 py-3 text-left flex items-center gap-3"
              :class="form.pace === p.id ? 'bg-[#2E2C29] text-white border-[#2E2C29]' : 'bg-white border-[#EDE6D3]'"
              :data-test="`wizard-pace-${p.id}`"
              @click="form.pace = p.id">
              <span class="flex-1"><span class="block font-bold">{{ p.label }}</span><span class="block text-xs opacity-70">{{ p.desc }}</span></span>
              <font-awesome-icon v-if="form.pace === p.id" icon="fa-solid fa-check" class="text-[#F3D06B]" />
            </button>
            <p class="text-xs text-[#8A8478]">會用掉 {{ planIdx.length + 1 }} 次 AI（先排大綱，再一天一天排{{ fill ? '空白的天' : '' }}）。想排得更貼近需求，可以先讓 AI 再問你幾題（多 1 次）。</p>
          </template>

          <!-- 4.5 第二輪追問（選填） -->
          <template v-else-if="step === FOLLOW">
            <h4 class="text-xl font-black">再多告訴我一點</h4>
            <p class="text-sm text-[#6E695F] -mt-2">AI 根據你前面的回答追問，答越多排得越準；不想答的跳過就好。</p>
            <div v-if="fu.status === 'loading'" class="py-8 flex flex-col items-center gap-3 text-[#6E695F]" data-test="wizard-fu-loading">
              <font-awesome-icon icon="fa-solid fa-spinner" spin class="text-2xl text-[#C99A12]" />
              <span class="text-sm font-bold">想問題中…</span>
            </div>
            <div v-else-if="fu.status === 'error'" class="rounded-xl bg-red-50 text-red-600 text-sm px-4 py-3 flex flex-col gap-2">
              <span>{{ fu.error }}</span>
              <button type="button" class="self-start font-bold underline" @click="loadFollowUps(true)">再試一次</button>
            </div>
            <template v-else>
              <section v-for="(q, qi) in fu.questions" :key="qi" class="flex flex-col gap-2" :data-test="`wizard-fu-${qi}`">
                <div class="font-bold">{{ q.q }}<span v-if="q.multi" class="ml-1 text-xs font-normal text-[#8A8478]">可複選</span></div>
                <div class="flex flex-wrap gap-2">
                  <button v-for="o in q.options" :key="o" type="button" class="px-3 h-9 rounded-full text-sm font-bold border"
                    :class="fu.picks[qi]?.includes(o) ? 'bg-[#E6B422] text-[#2E2C29] border-[#E6B422]' : 'bg-white border-[#EDE6D3]'"
                    @click="pickFollowUp(qi, o)">{{ o }}</button>
                </div>
                <input v-model="fu.other[qi]" type="text" placeholder="其他／補充" class="h-10 px-3 rounded-xl border border-[#EDE6D3] bg-white text-sm" />
              </section>
            </template>
          </template>

          <!-- 5. 結果 -->
          <template v-else>
            <div v-if="outlineError" class="rounded-xl bg-red-50 text-red-600 text-sm px-4 py-3 flex flex-col gap-2" data-test="wizard-error">
              <span>{{ outlineError }}</span>
              <button type="button" class="self-start font-bold underline" @click="start">再試一次</button>
            </div>
            <div v-else-if="!outline" data-test="wizard-loading">
              <PlanningCard busy title="阿琵先飛去探路" :notes="OUTLINE_NOTES" :days="planIdx.map(i => ({ day: i + 1, state: 'wait' }))" />
            </div>
            <template v-else>
              <PlanningCard v-if="flew" v-bind="planning" data-test="wizard-progress" />
              <div class="flex items-center gap-2">
                <span class="text-sm text-[#6E695F] flex-1">每天看一下，喜歡就按「採用」，不喜歡按「換一個」；按 <font-awesome-icon icon="fa-solid fa-pen" class="text-xs" /> 可以先跟 AI 說這天想怎麼排。沒採用的那天會留空白。<template v-if="fill && keptIdx.length">已經排好的天不會動。</template></span>
                <button type="button" class="text-xs font-bold text-[#C99A12] shrink-0" :disabled="!readyCount" data-test="wizard-adopt-all" @click="adoptAll">全部採用</button>
              </div>
              <template v-for="(d, i) in dayStates" :key="i">
              <section v-if="d.status === 'kept'" class="rounded-2xl bg-[#F6F3EA] border border-[#EDE6D3] px-4 py-3 flex items-center gap-2" :data-test="`wizard-kept-${i}`">
                <div class="flex-1 min-w-0">
                  <div class="text-xs text-[#8A8478]">Day {{ i + 1 }} · {{ dayLabel(i) }}</div>
                  <div class="text-sm text-[#55504A] truncate">{{ d.events.map(e => e.title).join('、') }}</div>
                </div>
                <span class="text-xs font-bold text-[#6E695F] bg-white rounded-full px-2 py-1 shrink-0"><font-awesome-icon icon="fa-solid fa-lock" class="mr-1" />已排好，不動</span>
              </section>
              <section v-else class="rounded-2xl bg-white border overflow-hidden"
                :class="d.adopted ? 'border-[#8FA177]' : 'border-[#EDE6D3]'" :data-test="`wizard-day-${i}`">
                <div class="px-4 pt-3 pb-2 flex items-start gap-2">
                  <div class="flex-1 min-w-0">
                    <div class="text-xs text-[#8A8478]">Day {{ i + 1 }} · {{ dayLabel(i) }}<span v-if="outline.days[i]?.area"> · {{ outline.days[i].area }}</span></div>
                    <div class="font-black">{{ outline.days[i]?.theme }}</div>
                    <div v-if="d.status === 'ready' && d.adjusted" class="text-xs text-[#4F6234] mt-0.5" :data-test="`wizard-settled-${i}`"><font-awesome-icon icon="fa-solid fa-stethoscope" class="mr-1" />已照交通時間自動調整 {{ d.adjusted }} 站，避免來不及到</div>
                  </div>
                  <span v-if="d.adopted" class="text-xs font-bold text-[#4F6234] bg-[#8FA177]/20 rounded-full px-2 py-1 shrink-0"><font-awesome-icon icon="fa-solid fa-check" /> 已採用</span>
                </div>
                <div v-if="d.status === 'loading'" class="px-4 pb-4 text-sm text-[#8A8478] flex items-center gap-2"><font-awesome-icon icon="fa-solid fa-spinner" spin />{{ d.retrying ? '這天內容比較多，拆成兩段重排中…' : '排這一天中…' }}</div>
                <div v-else-if="d.status === 'error'" class="px-4 pb-3 text-sm text-red-600">{{ d.error }}</div>
                <ol v-else-if="d.status === 'ready'" class="px-4 pb-2">
                  <li v-for="e in d.events" :key="e.id" class="py-1.5 flex gap-3 text-sm border-t border-[#F4F0E4] first:border-0">
                    <span class="w-11 shrink-0 tabular-nums text-[#8A8478]">{{ e.time }}</span>
                    <span class="flex-1 min-w-0">
                      <span class="font-bold">{{ e.title }}</span>
                      <font-awesome-icon v-if="e.lat && e.lng" icon="fa-solid fa-location-dot" class="ml-1 text-[10px] text-[#8FA177]" title="有 GPS 座標" />
                      <span v-if="e.notes" class="block text-xs text-[#8A8478] line-clamp-2">{{ e.notes }}</span>
                    </span>
                  </li>
                </ol>
                <SearchSuggestions v-if="d.status === 'ready'" :feature="[`plan-day-${i}`, `plan-day-${i}-details`]" class="px-3 pb-2" />
                <div v-if="d.status !== 'loading' && d.wishUsed" class="px-4 pb-2 text-xs text-[#8A8478]" :data-test="`wizard-wish-used-${i}`">
                  <font-awesome-icon icon="fa-solid fa-comment-dots" class="mr-1 text-[#C99A12]" />照你的指示：{{ d.wishUsed }}
                </div>
                <div v-if="d.wishOpen && d.status !== 'loading'" class="px-3 pb-2 flex flex-col gap-1.5">
                  <textarea v-model="d.wish" rows="2" maxlength="200" placeholder="想怎麼排這天？例如：這天主要想去某個地方、想多吃小吃、下午留給購物"
                    class="w-full px-3 py-2 rounded-xl border border-[#EDE6D3] bg-[#FBF8F0] text-sm resize-none" :data-test="`wizard-wish-${i}`" />
                  <span class="text-[11px] text-[#8A8478]">按「照指示重排」會用 1 次 AI，其他天不會變。</span>
                </div>
                <div class="px-3 pb-3 flex gap-2">
                  <button type="button" class="w-10 h-10 shrink-0 rounded-xl text-sm border disabled:opacity-40"
                    :class="d.wishOpen ? 'border-[#E6B422] bg-[#FDF6DC] text-[#8A6A0C]' : 'border-[#EDE6D3] text-[#6E695F]'"
                    :disabled="d.status === 'loading'" :aria-label="d.wishOpen ? '收起指示' : '告訴 AI 想怎麼排這天'" title="告訴 AI 想怎麼排這天"
                    :data-test="`wizard-wish-toggle-${i}`" @click="d.wishOpen = !d.wishOpen">
                    <font-awesome-icon icon="fa-solid fa-pen" />
                  </button>
                  <button type="button" class="flex-1 h-10 rounded-xl text-sm font-bold border border-[#EDE6D3] disabled:opacity-40"
                    :disabled="d.status === 'loading'" :data-test="`wizard-reroll-${i}`" @click="reroll(i)">
                    <font-awesome-icon icon="fa-solid fa-rotate" class="mr-1" />{{ d.wishOpen && d.wish?.trim() ? '照指示重排' : d.status === 'error' ? '再試一次' : '換一個' }}
                  </button>
                  <button type="button" class="flex-1 h-10 rounded-xl text-sm font-bold disabled:opacity-40"
                    :class="d.adopted ? 'bg-[#F1ECDD] text-[#55504A]' : 'bg-[#2E2C29] text-white'"
                    :disabled="d.status !== 'ready'" :data-test="`wizard-adopt-${i}`" @click="d.adopted = !d.adopted">
                    {{ d.adopted ? '取消採用' : '採用' }}
                  </button>
                </div>
              </section>
              </template>

              <section v-if="outline.guides.length" class="flex flex-col gap-2">
                <h5 class="font-black">攻略卡 <span class="text-xs font-normal text-[#8A8478]">勾選的會加到「攻略」的想去清單</span></h5>
                <label v-for="(g, gi) in outline.guides" :key="gi" class="rounded-2xl bg-white border border-[#EDE6D3] px-4 py-3 flex gap-3 cursor-pointer">
                  <input v-model="guidePicked[gi]" type="checkbox" class="mt-1 w-4 h-4 accent-[#E6B422]" />
                  <span class="flex-1 min-w-0">
                    <span class="font-bold"><font-awesome-icon :icon="g.icon" class="text-[#C99A12] mr-1.5" />{{ g.title }}</span>
                    <span class="block text-xs text-[#8A8478]">{{ g.location }}</span>
                    <span class="block text-sm text-[#55504A] mt-1">{{ g.desc }}</span>
                  </span>
                </label>
              </section>
              <SearchSuggestions feature="plan-outline" />
            </template>
          </template>
        </div>

        <footer class="px-5 py-3 border-t border-[#EDE6D3] shrink-0 flex flex-col gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <template v-if="step < 4">
            <button type="button" class="h-12 rounded-xl bg-[#2E2C29] text-white font-bold disabled:opacity-40" :disabled="!stepValid" data-test="wizard-next" @click="step++">下一步</button>
          </template>
          <template v-else-if="step === 4">
            <button type="button" class="h-12 rounded-xl bg-[#2E2C29] text-white font-bold disabled:opacity-40" :disabled="!aiAvailable" data-test="wizard-more" @click="openFollowUps">
              <font-awesome-icon icon="fa-solid fa-comments" class="mr-2 text-[#F3D06B]" />再回答幾題，排得更準
            </button>
            <button type="button" class="h-11 rounded-xl border border-[#EDE6D3] bg-white font-bold disabled:opacity-40" :disabled="!aiAvailable" data-test="wizard-start-plan" @click="start">
              直接排行程
            </button>
          </template>
          <template v-else-if="step === FOLLOW">
            <button type="button" class="h-12 rounded-xl bg-[#2E2C29] text-white font-bold disabled:opacity-40" :disabled="!aiAvailable || fu.status === 'loading'" data-test="wizard-fu-start" @click="start">
              <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="mr-2 text-[#F3D06B]" />{{ followUpCount ? `用這 ${followUpCount} 個回答排行程` : '略過，直接排行程' }}
            </button>
          </template>
          <template v-else-if="outline && fill">
            <p v-if="unadoptedDays.length" class="text-xs text-[#B4533A]" data-test="wizard-unadopted-hint">
              <font-awesome-icon icon="fa-solid fa-triangle-exclamation" class="mr-1" />{{ adoptedCount ? `${unadoptedLabel} 還沒採用，會維持空白` : '還沒有採用任何一天' }}
            </p>
            <button type="button" class="h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black disabled:opacity-40" :disabled="creating || !adoptedCount" data-test="wizard-fill-apply" @click="requestCreate">
              補進行程（採用 {{ adoptedCount }} / {{ planIdx.length }} 天）
            </button>
          </template>
          <template v-else-if="outline">
            <input v-model="title" type="text" placeholder="行程名稱" class="h-11 px-3 rounded-xl border border-[#EDE6D3] bg-white" data-test="wizard-title" />
            <label v-if="authStore.isSignedIn" class="flex items-center gap-2 text-sm">
              <input v-model="sync" type="checkbox" class="w-4 h-4 accent-[#E6B422]" />同步到雲端（可以邀請旅伴）
            </label>
            <label class="flex items-center gap-2 text-sm" data-test="wizard-checklist">
              <input v-model="withChecklist" type="checkbox" class="w-4 h-4 accent-[#E6B422]" />一併建立行前清單{{ aiAvailable ? '（AI 再依景點補充）' : '' }}
            </label>
            <label v-if="rideCount >= 2" class="flex items-center gap-2 text-sm" data-test="wizard-savings">
              <input v-model="openSavings" type="checkbox" class="w-4 h-4 accent-[#E6B422]" />建好後看看周遊券能不能省（這趟搭車 {{ rideCount }} 段）
            </label>
            <p v-if="unadoptedDays.length" class="text-xs text-[#B4533A]" data-test="wizard-unadopted-hint">
              <font-awesome-icon icon="fa-solid fa-triangle-exclamation" class="mr-1" />{{ adoptedCount ? `${unadoptedLabel} 還沒採用，建立後會是空白的一天` : '還沒有採用任何一天' }}
            </p>
            <button type="button" class="h-12 rounded-xl bg-[#E6B422] text-[#2E2C29] font-black disabled:opacity-40" :disabled="creating || !title.trim()" data-test="wizard-create" @click="requestCreate">
              建立行程（採用 {{ adoptedCount }} / {{ dayStates.length }} 天）
            </button>
          </template>
        </footer>
      </div>
    </div>
  </transition>
  <ConfirmModal :isOpen="createConfirm" :title="adoptedCount ? '有幾天還沒採用' : '一天都還沒採用'" :message="createConfirmMessage" confirm-text="照樣建立"
    @close="createConfirm = false" @confirm="create" />
</template>

<script setup lang="ts">
import { collectLegs } from '../utils/passCalc'
import { useRouter } from 'vue-router'
import SearchSuggestions from './SearchSuggestions.vue'
import PlanningCard from './mascot/PlanningCard.vue'
import { computed, onBeforeUnmount, onMounted, reactive, ref, toRef, watch } from 'vue'
import { withWait } from '../composables/useWait'
import ConfirmModal from './ConfirmModal.vue'
import { useDynamicZIndex } from '../composables/useZIndex'
import { useAiAvailable } from '../composables/useAiAvailable'
import { useTripStore } from '../stores/trip'
import { useTripListStore } from '../stores/tripList'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { DESTINATION_PRESETS, findPreset } from '../data/destinations'
import { uploadLocalTrip } from '../services/cloudSync'
import { dataUrlToAiImage, toAiError, type AiErrorKind, type AiImage } from '../services/geminiClient'
import { addDaysIso, emptyBooked, emptyFlight, emptyStay, hasBooked, mergeParsed, parseBookings, stayFilled, stayOnNight } from '../services/bookings'
import { shrinkImageDataUrl } from '../utils/imageResize'
import { CATEGORY_IDS, CATEGORY_ORDER, buildTemplate, detectCtx, type TemplateItem } from '../data/checklistTemplates'
import { stopsOf, suggestChecklist } from '../services/checklistAi'
import { clearWizardDraft, fillDraftKey, loadWizardDraft, saveWizardDraft, WIZARD_DRAFT_KEY, type WizardDraft } from '../services/wizardDraft'
import { passportEntries } from '../services/passport'
import { experience, historyFor, pastTripCount } from '../services/experience'
import { carryOverWishes, sameName, wishToGuide } from '../utils/experience'
import {
  COMPANIONS, INTERESTS, PACES, askFollowUps, planDay, planOutline, toGuide,
  type Companion, type FollowUpQuestion, type KeptDay, type Pace, type PlannerAnswers, type TripOutline,
} from '../services/tripPlanner'
import type { Event, Guide } from '../stores/types'
import { tripToBooked } from '../utils/tripBooked'
import { mergeOrders, ordersToBooked, placeOrders, tripFromOrders } from '../utils/planOrders'
import type { OrderDraft } from '../utils/orders'
import { openOrderImportFor } from '../composables/useOrderImport'
import { savePending } from '../services/orders'

/** fill：在目前的行程補排空白的天（已經排好的天不動），不是開新行程 */
const props = defineProps<{ isOpen: boolean; fill?: boolean }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'created', id: string): void }>()

const MAX_DAYS = 14
/** 步驟：0–4 基本 5 題（1 是已訂好的，選填）、5 第二輪追問（選填）、6 結果 */
const QUESTIONS = 5
const FOLLOW = 5
const RESULT = 6
const { zIndex } = useDynamicZIndex(toRef(props, 'isOpen'))
const store = useTripStore()
const router = useRouter()
const tripList = useTripListStore()
const authStore = useAuthStore()
const notify = useNotificationStore()
const aiAvailable = useAiAvailable()

const nextWeek = () => {
  const d = new Date()
  d.setDate(d.getDate() + 30)
  return d.toISOString().slice(0, 10)
}

const step = ref(0)
const form = reactive({
  destId: 'jp',
  country: '',
  city: '',
  startDate: nextWeek(),
  days: 5,
  companion: 'friends' as Companion,
  people: 3,
  interests: [] as string[],
  note: '',
  pace: 'normal' as Pace,
  booked: emptyBooked(),
  /** 匯入的訂單，建立行程時補上確認碼 */
  orders: [] as OrderDraft[],
  /** 經驗回流：要帶進來的沒去成地方（比對用的 key） */
  carryPicked: [] as string[],
  /** 這次要不要參考過去的旅行 */
  useHistory: true,
})

// ===== 經驗回流 =====
const CARRY_PREVIEW = 6
const carryAll = ref(false)
const carryList = computed(() => (experience.useHistory
  ? carryOverWishes(passportEntries.value, { country: form.destId, countryName: form.country.trim() })
  : []))
const carryShown = computed(() => (carryAll.value ? carryList.value : carryList.value.slice(0, CARRY_PREVIEW)))
const carryPickedList = computed(() => carryList.value.filter(w => form.carryPicked.includes(w.key)))
/** 換目的地：重新預設勾選「一定要」的 */
const resetCarry = () => {
  carryAll.value = false
  form.carryPicked = carryList.value.filter(w => w.must).map(w => w.key)
}
const pickDest = (id: string) => {
  if (form.destId === id) return
  form.destId = id
  resetCarry()
}
const toggleCarry = (key: string) => {
  form.carryPicked = form.carryPicked.includes(key) ? form.carryPicked.filter(k => k !== key) : [...form.carryPicked, key]
}
const historyTrips = computed(() => (experience.useHistory ? pastTripCount() : 0))

type DayState = { status: 'loading' | 'ready' | 'error' | 'kept'; events: Event[]; adopted: boolean; error: string; tried: string[]; split?: boolean; retrying?: boolean; wish?: string; wishOpen?: boolean; wishUsed?: string }
const outline = ref<TripOutline | null>(null)
const outlineError = ref('')
/** 交出前過體檢自動調整了幾站（跟 DayState 分開寫，方便和其他改動合併） */
type DaySettle = { adjusted?: number }
const dayStates = ref<(DayState & DaySettle)[]>([])
const guidePicked = ref<boolean[]>([])
const title = ref('')
const sync = ref(true)
const withChecklist = ref(true)
const creating = ref(false)
let controller: AbortController | null = null

// ===== 補排模式：照目前行程預填，已經排好的天不動 =====
const draftKey = () => (props.fill ? fillDraftKey(store.id || 'local') : WIZARD_DRAFT_KEY)
/** 行程已經有天數：日期、天數跟著行程，不能改 */
const datesLocked = computed(() => !!props.fill && store.days.length > 0)
const prefilledBooked = ref(false)
const keptIdx = computed(() => (props.fill ? Array.from({ length: form.days }, (_, i) => i).filter(i => !!store.days[i]?.events?.length) : []))
/** 要排的天：開新行程是每一天，補排只排空白的天 */
const planIdx = computed(() => Array.from({ length: form.days }, (_, i) => i).filter(i => !keptIdx.value.includes(i)))
const keptDays = computed<KeptDay[]>(() => keptIdx.value.map(i => ({ day: i, spots: store.days[i].events.map(e => e.title).filter(Boolean) })))
const dayList = (idx: number[]) => idx.map(i => `Day ${i + 1}`).join('、')

const prefillFromTrip = () => {
  const dest = store.settings.destination
  const p = dest ? findPreset(dest.id) : findPreset('jp')
  form.destId = p ? p.id : 'custom'
  form.country = p ? '' : (dest?.country || '')
  form.city = dest?.city || ''
  form.startDate = store.startDate || nextWeek()
  form.days = store.days.length ? Math.min(store.days.length, MAX_DAYS) : 5
  const n = Math.max(1, store.travelers.length)
  form.companion = n === 1 ? 'solo' : n === 2 ? 'couple' : 'friends'
  form.people = n
  form.booked = tripToBooked(store.days, store.startDate)
  prefilledBooked.value = hasBooked(form.booked)
}

let ordersUsed = false
watch(() => props.isOpen, open => {
  if (!open) return
  step.value = 0
  form.useHistory = true
  if (props.fill) prefillFromTrip()
  // 上次建立時用掉的訂單，不要再放進下一趟
  if (ordersUsed) form.orders = []
  ordersUsed = false
  resetCarry()
  outline.value = null
  outlineError.value = ''
  flew.value = false
  dayStates.value = []
  sync.value = true
  withChecklist.value = true
  Object.assign(fu, { status: 'idle', questions: [], picks: [], other: [], error: '', key: '' })
  resumable.value = loadWizardDraft<DraftData>(Date.now(), draftKey())
})

// 第二輪追問
const fu = reactive({
  status: 'idle' as 'idle' | 'loading' | 'ready' | 'error',
  questions: [] as FollowUpQuestion[],
  picks: [] as string[][],
  other: [] as string[],
  error: '',
  /** 問題是根據哪一版基本回答產生的；改了前面的回答就重問 */
  key: '',
})
const baseKey = () => JSON.stringify({ ...form })
const openFollowUps = () => {
  step.value = FOLLOW
  if (fu.key !== baseKey() || fu.status === 'error') loadFollowUps()
}
async function loadFollowUps(force = false) {
  if (!force && fu.status === 'loading') return
  controller?.abort()
  controller = new AbortController()
  fu.status = 'loading'
  fu.error = ''
  fu.key = baseKey()
  try {
    const qs = await askFollowUps({ ...answers.value, followUps: [] }, { config: aiConfig(), signal: controller.signal })
    if (!qs.length) throw new Error('AI 沒想出問題，可以直接排行程')
    fu.questions = qs
    fu.picks = qs.map(() => [])
    fu.other = qs.map(() => '')
    fu.status = 'ready'
  } catch (e) {
    const err = toAiError(e)
    if (err.kind === 'aborted') return
    fu.status = 'error'
    fu.error = err.message
  }
}
// ===== 草稿：存在這台裝置，關掉再打開可以接著排 =====
type DraftData = {
  step: number
  form: typeof form
  fu: { status: string; questions: FollowUpQuestion[]; picks: string[][]; other: string[]; key: string }
  outline: TripOutline | null
  dayStates: DayState[]
  guidePicked: boolean[]
  title: string
  sync: boolean
  withChecklist: boolean
}
const resumable = ref<WizardDraft<DraftData> | null>(null)
const resumeSummary = computed(() => {
  const d = resumable.value?.data
  if (!d) return ''
  const place = (d.form.city || '').trim() || findPreset(d.form.destId)?.country || d.form.country || '行程'
  const head = `${place} ${d.form.days} 天`
  if (d.step < RESULT) return `${head}，題目回答到一半。`
  if (!d.outline) return `${head}，大綱還沒排好。`
  const todo = d.dayStates.filter(x => x.status !== 'kept')
  const ready = todo.filter(x => x.status === 'ready').length
  return `${head}，已排好 ${ready} / ${todo.length} 天${ready < todo.length ? '，剩下的會接著排' : ''}。`
})
const snapshot = (): DraftData => JSON.parse(JSON.stringify({
  step: step.value,
  form,
  fu: { status: fu.status, questions: fu.questions, picks: fu.picks, other: fu.other, key: fu.key },
  outline: outline.value,
  dayStates: dayStates.value,
  guidePicked: guidePicked.value,
  title: title.value,
  sync: sync.value,
  withChecklist: withChecklist.value,
}))
// 回答到第 2 題以後才存；排好一天就存一次
watch([step, form, fu, outline, dayStates, guidePicked, title, sync, withChecklist], () => {
  if (!props.isOpen || step.value < 1 || creating.value) return
  resumable.value = null
  saveWizardDraft(snapshot(), Date.now(), draftKey())
}, { deep: true })

const discardDraft = () => {
  clearWizardDraft(draftKey())
  resumable.value = null
}

async function resume() {
  const d = resumable.value?.data
  resumable.value = null
  if (!d) return
  Object.assign(form, d.form)
  if (datesLocked.value) {
    // 補排：日期、天數以現在的行程為準；草稿存下後才排好的天改成不動
    form.startDate = store.startDate
    form.days = Math.min(store.days.length, MAX_DAYS)
  }
  Object.assign(fu, { ...d.fu, error: '' })
  outline.value = d.outline
  // 排到一半的天（關掉時還在轉圈）重新排；已經排好、採用的保留
  dayStates.value = d.dayStates.slice(0, form.days).map((x, i) => (keptIdx.value.includes(i) ? keptState(i) : { ...x, retrying: false }))
  guidePicked.value = d.guidePicked
  title.value = d.title
  sync.value = d.sync
  withChecklist.value = d.withChecklist
  step.value = d.step
  if (step.value === FOLLOW && fu.status === 'loading') loadFollowUps(true)
  if (step.value !== RESULT) return
  if (!outline.value) return start()
  controller?.abort()
  controller = new AbortController()
  const todo = dayStates.value.map((x, i) => (x.status === 'loading' ? i : -1)).filter(i => i >= 0)
  flew.value = todo.length > 0
  await runDays(todo)
}

// 排行程中關分頁或重新整理：瀏覽器先跳確認（關掉了也沒關係，草稿已存）
const busy = computed(() => props.isOpen && step.value === RESULT && (!outline.value && !outlineError.value || dayStates.value.some(d => d.status === 'loading')))
const onBeforeUnload = (e: BeforeUnloadEvent) => {
  if (!busy.value) return
  e.preventDefault()
  e.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))

const pickFollowUp = (qi: number, o: string) => {
  const q = fu.questions[qi]
  const cur = fu.picks[qi] || (fu.picks[qi] = [])
  const i = cur.indexOf(o)
  if (i >= 0) cur.splice(i, 1)
  else if (q?.multi) cur.push(o)
  else cur.splice(0, cur.length, o)
}
const followUpLines = computed(() => fu.status !== 'ready' || fu.key !== baseKey() ? [] : fu.questions
  .map((q, i) => {
    const a = [...(fu.picks[i] || []), (fu.other[i] || '').trim()].filter(Boolean)
    return a.length ? `${q.q}：${a.join('、')}` : ''
  })
  .filter(Boolean))
const followUpCount = computed(() => followUpLines.value.length)

const stepValid = computed(() => {
  if (step.value === 0 && props.fill && !planIdx.value.length) return false
  if (step.value === 0) return (form.destId !== 'custom' || !!form.country.trim()) && !!form.startDate && form.days >= 1
  return true
})

const pickCompanion = (id: Companion) => {
  form.companion = id
  if (id === 'solo') form.people = 1
  else if (id === 'couple') form.people = 2
  else if (form.people < 3) form.people = 3
}

const toggleInterest = (t: string) => {
  const i = form.interests.indexOf(t)
  if (i >= 0) form.interests.splice(i, 1)
  else form.interests.push(t)
}

// 已訂好的
const endDate = computed(() => addDaysIso(form.startDate, form.days - 1))
const addFlight = (k: 'outbound' | 'inbound') => { form.booked[k] = emptyFlight(k === 'outbound' ? form.startDate : endDate.value) }
const addStay = () => {
  const last = form.booked.stays[form.booked.stays.length - 1]
  const from = last?.checkOut || form.startDate
  form.booked.stays.push(emptyStay(from, from < endDate.value ? endDate.value : addDaysIso(from, 1)))
}
const uncoveredNights = computed(() => Array.from({ length: Math.max(0, form.days - 1) }, (_, i) => addDaysIso(form.startDate, i))
  .filter(d => !stayOnNight(form.booked, d))
  .map(d => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`))
const flightDateWarning = computed(() => {
  const o = form.booked.outbound, r = form.booked.inbound
  if (o?.date && o.date !== form.startDate) return `去程日期 ${o.date} 跟出發日 ${form.startDate} 不同，排行程會用航班的日期`
  if (r?.date && r.date !== endDate.value) return `回程日期 ${r.date} 跟最後一天 ${endDate.value} 不同（共 ${form.days} 天）`
  return ''
})
const pasteText = ref('')
const parsing = ref(false)
const parseMsg = ref('')
const parseError = ref(false)
async function readBooking(image?: AiImage) {
  parsing.value = true
  parseMsg.value = ''
  parseError.value = false
  try {
    const r = await parseBookings({ text: image ? undefined : pasteText.value, image }, { config: aiConfig(), year: Number(form.startDate.slice(0, 4)) || new Date().getFullYear() })
    if (!r.flights.length && !r.stays.length && !r.other) throw new Error('沒讀到航班或住宿，可以手動填')
    Object.assign(form.booked, mergeParsed(form.booked, r))
    // 航班日期對得上就順便調整出發日、天數
    const o = form.booked.outbound, b = form.booked.inbound
    if (o?.date) form.startDate = o.date
    if (o?.date && b?.date && b.date >= o.date) form.days = Math.min(MAX_DAYS, Math.round((new Date(b.date).getTime() - new Date(o.date).getTime()) / 86400000) + 1)
    parseMsg.value = `讀到 ${r.flights.length} 個航班、${r.stays.length} 間住宿${r.other ? '、其他預訂' : ''}，請確認一下`
    pasteText.value = ''
  } catch (e) {
    parseError.value = true
    parseMsg.value = toAiError(e).message
  } finally {
    parsing.value = false
  }
}
/** 匯入訂單核對好的：填進下面的欄位，日期、天數跟著改 */
function takeOrders(list: OrderDraft[]) {
  form.orders = mergeOrders(form.orders, list)
  Object.assign(form.booked, ordersToBooked(form.orders, form.booked))
  const t = tripFromOrders(form.orders, form)
  if (t.startDate) form.startDate = t.startDate
  if (t.days) form.days = Math.min(MAX_DAYS, t.days)
  parseError.value = false
  parseMsg.value = `帶進 ${list.length} 筆訂單，請確認一下`
}
async function onBookingImage(ev: globalThis.Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const url = await new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = rej; fr.readAsDataURL(file) })
  await readBooking(dataUrlToAiImage(await shrinkImageDataUrl(url, 1600, 0.82, 0)))
}

const preset = computed(() => findPreset(form.destId))
const answers = computed<PlannerAnswers>(() => {
  const country = preset.value?.country || form.country.trim()
  const countryEn = preset.value?.countryEn || form.country.trim()
  const city = form.city.trim()
  return {
    place: city ? `${city}, ${country}（${countryEn}）` : `${country}（${countryEn}）`,
    startDate: form.startDate,
    days: form.days,
    companion: form.companion,
    travelerCount: form.companion === 'solo' ? 1 : form.people,
    pace: form.pace,
    interests: [...form.interests],
    note: form.note,
    currency: preset.value?.currency || 'USD',
    followUps: followUpLines.value,
    booked: hasBooked(form.booked) ? JSON.parse(JSON.stringify(form.booked)) : undefined,
    carryOver: carryPickedList.value.map(w => w.name),
    history: form.useHistory ? historyFor() : '',
    kept: keptDays.value.length ? keptDays.value : undefined,
  }
})

const dayLabel = (i: number) => {
  const d = new Date(form.startDate + 'T00:00:00')
  d.setDate(d.getDate() + i)
  return `${d.getMonth() + 1}/${d.getDate()}（${'日一二三四五六'[d.getDay()]}）`
}

const aiConfig = () => store.settings.aiSettings || null

/** 這幾種失敗通常是這天內容太多，一次寫不完：拆成兩段再排一次 */
const SPLIT_RETRY: AiErrorKind[] = ['timeout', 'truncated', 'parse']

async function loadDay(i: number, avoid?: string[], wish = '') {
  const state = dayStates.value[i]
  if (!outline.value || !state) return
  state.status = 'loading'
  state.error = ''
  state.adopted = false
  state.retrying = false
  // 先一次排完；逾時或寫太長被截斷就自動拆兩段（先排站點、再補交通細節，各自完整思考）再排一次，之後這天的「換一個／再試一次」也沿用拆段
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await planDay(answers.value, outline.value, i, { config: aiConfig(), signal: controller?.signal, avoid, split: state.split, wish: wish || undefined })
      if (!r.events.length) throw new Error('AI 沒排出這天的行程，請按「再試一次」')
      state.events = r.events
      state.tried.push(...r.events.map(e => e.title))
      state.wishUsed = wish || ''
      state.status = 'ready'
      state.retrying = false
      state.adjusted = r.adjusted || 0
      return
    } catch (e) {
      const err = toAiError(e)
      if (err.kind === 'aborted') return
      if (SPLIT_RETRY.includes(err.kind) && !state.split) {
        state.split = true
        state.retrying = true
        continue
      }
      state.status = 'error'
      state.retrying = false
      state.error = err.kind === 'timeout' ? 'AI 這次回應太慢，請按「再試一次」'
        : err.kind === 'truncated' || err.kind === 'parse' ? 'AI 這次沒寫完，請按「再試一次」' : err.message
      return
    }
  }
}

async function start() {
  controller?.abort()
  controller = new AbortController()
  step.value = RESULT
  outline.value = null
  outlineError.value = ''
  flew.value = true
  try {
    const o = await planOutline(answers.value, { config: aiConfig(), signal: controller.signal })
    outline.value = o
    title.value = o.title
    const existing = new Set(Object.keys(store.attractionGuides || {}))
    guidePicked.value = o.guides.map(g => !props.fill || !existing.has(g.title))
    dayStates.value = o.days.map((_, i) => (keptIdx.value.includes(i) ? keptState(i) : { status: 'loading', events: [], adopted: false, error: '', tried: [] }))
    await runDays(o.days.map((_, i) => i).filter(i => !keptIdx.value.includes(i)))
  } catch (e) {
    const err = toAiError(e)
    if (err.kind !== 'aborted') outlineError.value = err.message
  }
}

/** 一次排兩天，避免同時打太多請求 */
async function runDays(indices: number[]) {
  const queue = [...indices]
  const worker = async () => {
    while (queue.length) await loadDay(queue.shift()!)
  }
  await Promise.all([worker(), worker()])
}

/** 換一個：有打開指示欄又有寫字，就照指示重排（指示保留，之後再按也沿用） */
const reroll = (i: number) => {
  const d = dayStates.value[i]
  if (!d || d.status === 'loading') return
  return loadDay(i, d.tried.slice(-12), d.wishOpen ? d.wish?.trim() || '' : '')
}
// ---- 等 AI 的時候：阿琵探路的卡片 ----
/** 這次打開有真的在排才出現；整個過程都留著，下面的內容才不會跳來跳去 */
const flew = ref(false)
const OUTLINE_NOTES = ['正在規劃整趟路線…', '順路的地方會排在同一天', '會避開公休日', '最後一天會留時間去機場或車站']
const planning = computed(() => {
  const days = planIdx.value.map(i => {
    const s = dayStates.value[i]?.status
    return { day: i + 1, state: s === 'ready' ? 'done' as const : s === 'error' ? 'error' as const : 'wait' as const }
  })
  const done = days.filter(d => d.state === 'done').length, failed = days.filter(d => d.state === 'error').length
  if (done + failed < days.length) return { days, busy: true, title: `阿琵還在探路，排好 ${done} / ${days.length} 天`, notes: ['排好的天可以先往下看'] }
  if (failed) return { days, busy: true, title: `排好 ${done} 天，${failed} 天沒排成功`, notes: ['往下找到那一天，按「再試一次」'] }
  return { days, busy: false, title: days.length > 1 ? `${days.length} 天都排好了` : '排好了', notes: ['看看喜不喜歡，不喜歡再換'] }
})
const readyCount = computed(() => dayStates.value.filter(d => d.status === 'ready').length)
// 採用的天裡搭車的段數：夠多才問要不要試算票券
const openSavings = ref(false)
const rideCount = computed(() => collectLegs(dayStates.value.filter(d => d.adopted).map(d => ({ dateStr: '', events: d.events })), store.settings.currency, store.currencies).length)
const adoptedCount = computed(() => dayStates.value.filter(d => d.adopted).length)
const adoptAll = () => dayStates.value.forEach(d => { if (d.status === 'ready') d.adopted = true })

/** 已排好的天放進結果只給人看，不能採用、不能重排 */
const keptState = (i: number): DayState => ({ status: 'kept', events: JSON.parse(JSON.stringify(store.days[i]?.events || [])), adopted: false, error: '', tried: [] })
const unadoptedDays = computed(() => dayStates.value.map((d, i) => (d.adopted || d.status === 'kept' ? -1 : i)).filter(i => i >= 0))
const unadoptedLabel = computed(() => unadoptedDays.value.map(i => `Day ${i + 1}`).join('、'))
const createConfirm = ref(false)
const createConfirmMessage = computed(() => props.fill
  ? `${unadoptedLabel.value} 還沒按「採用」，補進行程後這幾天會維持空白。確定嗎？（可以先按「全部採用」）`
  : adoptedCount.value
  ? `${unadoptedLabel.value} 還沒按「採用」，建立後這幾天會是空白的，要自己排。確定要建立嗎？（可以先按「全部採用」）`
  : '每一天都還沒按「採用」，建立後會是一份只有日期的空白行程（攻略卡還是會加進去）。確定要建立嗎？')

// 防呆：有沒採用的天先提醒
const requestCreate = () => {
  if (unadoptedDays.value.length) createConfirm.value = true
  else create()
}

/** 補排：把採用的天寫進目前的行程（已經有行程的天不會被蓋掉） */
function applyFill() {
  if (!outline.value) return
  const guides: Record<string, Guide> = {}
  outline.value.guides.forEach((g, i) => { if (guidePicked.value[i] && !guides[g.title]) guides[g.title] = toGuide(g, i) })
  carryPickedList.value.forEach((w, i) => {
    if (!Object.keys(guides).some(k => sameName(k, w.name)) && !Object.keys(store.attractionGuides || {}).some(k => sameName(k, w.name))) guides[w.name] = wishToGuide(w, i)
  })
  const p = preset.value
  const { filled, skipped } = store.fillPlannedDays({
    startDate: form.startDate,
    destination: p
      ? { id: p.id, country: p.country, city: form.city.trim(), language: p.language, languageName: p.languageName }
      : { id: 'custom', country: form.country.trim(), city: form.city.trim(), language: 'en-US', languageName: '英語' },
    days: dayStates.value.map(d => (d.adopted ? d.events : null)),
    guides,
    dayCount: form.days,
  })
  if (!filled && !skipped) return
  clearWizardDraft(draftKey())
  notify.add(skipped ? `已補進 ${filled} 天；${skipped} 天在這段時間已經有行程，沒有動` : `已補進 ${filled} 天行程`, skipped ? 'warning' : 'success')
  emit('close')
}

async function create() {
  createConfirm.value = false
  if (!outline.value || creating.value) return
  if (props.fill) return applyFill()
  creating.value = true
  try {
    const name = title.value.trim()
    const id = tripList.createTrip(name)
    store.initBlankTrip(id, name)
    const guides: Record<string, Guide> = {}
    outline.value.guides.forEach((g, i) => { if (guidePicked.value[i] && !guides[g.title]) guides[g.title] = toGuide(g, i) })
    // 上次沒去成、這次勾選帶進來的（AI 已經做成攻略卡的就不重複）
    carryPickedList.value.forEach((w, i) => {
      if (!Object.keys(guides).some(k => sameName(k, w.name))) guides[w.name] = wishToGuide(w, i)
    })
    const p = preset.value
    const { days, left } = placeOrders({ days: dayStates.value.map(d => ({ dateStr: '', events: d.adopted ? d.events : [] })), backups: [], startDate: form.startDate }, form.orders, true)
    store.applyPlannedTrip({
      startDate: form.startDate,
      destination: p
        ? { id: p.id, country: p.country, city: form.city.trim(), language: p.language, languageName: p.languageName }
        : { id: 'custom', country: form.country.trim(), city: form.city.trim(), language: 'en-US', languageName: '英語' },
      days: days.map(d => d.events),
      guides,
      travelerCount: answers.value.travelerCount,
    })
    const ctx = withChecklist.value ? detectCtx({ dest: store.settings.destination?.id || 'custom', startDate: store.startDate, days: store.days, people: store.travelers.length }) : null
    if (ctx) addChecklistItems(buildTemplate(ctx))
    if (authStore.isSignedIn && sync.value) {
      try {
        await withWait('正在建立行程', () => uploadLocalTrip(id), '同步到雲端，好了就能用')
      } catch (e) {
        console.error(e)
        notify.add('新行程暫時只存在這台裝置，稍後可在行程清單上傳', 'warning')
      }
    }
    clearWizardDraft(draftKey())
    ordersUsed = true
    if (left.length) {
      savePending(store.id, left)
      notify.add(`還有 ${left.length} 筆訂單要你看一下放哪裡，到「預訂」→「匯入訂單」`, 'info')
    }
    notify.add(`已建立「${name}」`, 'success')
    if (ctx && aiAvailable.value) supplementChecklist(store.id || id, ctx)
    emit('created', id)
    emit('close')
    if (openSavings.value && rideCount.value >= 2) router?.push({ path: '/', query: { savings: '1' } })
  } finally {
    creating.value = false
  }
}

const addChecklistItems = (items: TemplateItem[]) => store.addChecklistTemplate(CATEGORY_ORDER.map(name => ({
  id: CATEGORY_IDS[name], name, items: items.filter(i => i.category === name).map(i => i.text),
})))

/** 建立後在背景請 AI 依景點補幾項清單；使用者已經換到別的行程就不加 */
async function supplementChecklist(tripId: string, ctx: ReturnType<typeof detectCtx>) {
  try {
    const items = await suggestChecklist({
      place: store.destination.placeZh || store.destination.country,
      ctx,
      stops: stopsOf(store.days),
      existing: store.checklists.flatMap(c => c.items.map(i => i.text)),
    }, { config: aiConfig() })
    if ((store.id || '') !== tripId || !items.length) return
    const n = addChecklistItems(items)
    if (n) notify.add(`AI 依行程在清單補了 ${n} 項`, 'success')
  } catch (e) {
    console.warn('AI 補充清單失敗', e)
  }
}

const requestClose = () => {
  if (creating.value) return
  controller?.abort()
  if (step.value === RESULT) notify.add(props.fill ? '排到一半的已存在這台裝置，下次在空白的天按「用 AI 生成行程」可以接著排' : '排到一半的行程已存在這台裝置，下次打開「AI 幫我排一趟」可以接著排', 'info')
  emit('close')
}

const openAiSettings = () => {
  controller?.abort()
  emit('close')
  store.setSettingsOpen(true, 'ai')
}
</script>
