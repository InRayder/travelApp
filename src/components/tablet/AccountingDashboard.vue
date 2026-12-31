<template>
  <!-- 記帳儀表板（POC「記帳 平板版」）；compact＝手機：只顯示總支出，其他統計點「更多」才展開 -->
  <div class="h-full overflow-y-auto bg-[#FDFCF6] text-[#33312D]">
    <div
      class="max-w-[1240px] mx-auto flex flex-col"
      :class="compact ? 'px-4 pt-1 pb-[calc(120px+env(safe-area-inset-bottom))] gap-4' : 'px-8 pt-[max(28px,env(safe-area-inset-top))] pb-32 gap-5'"
    >
      <header class="flex flex-wrap" :class="compact ? 'items-center gap-2' : 'items-end gap-3.5'">
        <div class="flex-1" :class="compact ? 'min-w-0' : 'min-w-[240px]'">
          <div class="text-sm text-[#6E695F]" :class="compact ? 'whitespace-nowrap' : ''"><template v-if="!compact">{{ store.title || '我的旅程' }}・</template>{{ travelers.length }} 人分帳</div>
          <div v-if="!compact" class="mt-0.5 flex items-center gap-3"><h1 class="font-black text-[30px]">記帳分帳</h1><ScopeMark kind="all" /></div>
        </div>
        <button v-if="aiAvailable && store.canEditExpenses" type="button" class="h-11 px-3.5 rounded-xl bg-white border border-[#E5DFCE] text-[15px] font-bold flex items-center gap-2" data-test="acc-snap-receipt" :class="locked ? 'opacity-50' : ''" @click="store.guardExpense() && openAiSnap('receipt')">
          <font-awesome-icon :icon="locked ? 'fa-solid fa-lock' : 'fa-solid fa-camera'" />拍收據
        </button>
        <button type="button" class="h-11 px-[18px] rounded-xl bg-[#2E2C29] text-white text-[15px] font-bold flex items-center gap-2" :class="locked ? 'opacity-50' : ''" data-tour="expense" data-test="acc-add" :title="locked ? '已結算，記帳鎖住了' : ''" @click="emit('add')">
          <font-awesome-icon :icon="locked || store.isArchived ? 'fa-solid fa-lock' : 'fa-solid fa-plus'" />記一筆
        </button>
      </header>

      <ExpenseClashCard />

      <!-- 手機：總支出卡＋「更多」展開其餘統計 -->
      <div v-if="compact" class="rounded-[18px] bg-[#2E2C29] text-white px-[18px] py-4">
        <div class="flex items-end gap-3">
          <div class="flex-1 min-w-0">
            <div class="text-[13px] text-[#E8D9A8]">總支出</div>
            <div class="text-[30px] leading-tight font-black tabular-nums">{{ yen(total) }}</div>
            <div v-if="twdRate" class="text-[13px] text-[#D7D2C6]">≈ NT$ {{ Math.round(total * twdRate).toLocaleString() }}</div>
          </div>
          <button
            type="button"
            class="h-9 px-3 rounded-full bg-white/10 text-[13px] text-[#F3D06B] flex items-center gap-1.5 shrink-0"
            :aria-expanded="statsOpen"
            data-test="acc-stats-toggle"
            @click="statsOpen = !statsOpen"
          >
            {{ statsOpen ? '收合' : '更多' }}<font-awesome-icon :icon="statsOpen ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down'" class="text-[10px]" />
          </button>
        </div>
        <div v-if="statsOpen" class="grid grid-cols-3 gap-2 mt-3.5 pt-3.5 border-t border-white/10" data-test="acc-stats-more">
          <div class="min-w-0">
            <div class="text-xs text-[#BDB8AD]">每人平均</div>
            <div class="text-base font-bold tabular-nums truncate">{{ yen(total / Math.max(1, travelers.length)) }}</div>
          </div>
          <div class="min-w-0">
            <div class="text-xs text-[#BDB8AD] truncate">{{ nm(me) }}先付了</div>
            <div class="text-base font-bold tabular-nums truncate">{{ yen(paidByMe) }}</div>
          </div>
          <div class="min-w-0">
            <div class="text-xs text-[#BDB8AD]">每日平均</div>
            <div class="text-base font-bold tabular-nums truncate">{{ yen(total / Math.max(1, dayCount)) }}</div>
            <div class="text-[11px] text-[#BDB8AD]">{{ expenses.length }} 筆・{{ dayCount }} 天</div>
          </div>
        </div>
      </div>

      <div v-else class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div class="rounded-[18px] bg-[#2E2C29] text-white px-[18px] py-4">
          <div class="text-[13px] text-[#E8D9A8]">總支出</div>
          <div class="text-[28px] font-black tabular-nums">{{ yen(total) }}</div>
          <div v-if="twdRate" class="text-[13px] text-[#D7D2C6]">≈ NT$ {{ Math.round(total * twdRate).toLocaleString() }}</div>
        </div>
        <div class="rounded-[18px] bg-white border border-[#EEE8D8] px-[18px] py-4">
          <div class="text-[13px] text-[#6E695F]">每人平均</div>
          <div class="text-[28px] font-black tabular-nums">{{ yen(total / Math.max(1, travelers.length)) }}</div>
        </div>
        <div class="rounded-[18px] bg-white border border-[#EEE8D8] px-[18px] py-4">
          <div class="text-[13px] text-[#6E695F]">{{ nm(me) }}先付了</div>
          <div class="text-[28px] font-black tabular-nums">{{ yen(paidByMe) }}</div>
        </div>
        <div class="rounded-[18px] bg-white border border-[#EEE8D8] px-[18px] py-4">
          <div class="text-[13px] text-[#6E695F]">每日平均</div>
          <div class="text-[28px] font-black tabular-nums">{{ yen(total / Math.max(1, dayCount)) }}</div>
          <div class="text-[13px] text-[#6E695F]">{{ expenses.length }} 筆・{{ dayCount }} 天</div>
        </div>
      </div>

      <div class="grid gap-5 items-start grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <section class="rounded-[20px] bg-white border border-[#EEE8D8] overflow-hidden">
          <div class="flex items-center gap-2 py-3.5 border-b border-[#F0EBDD]" :class="compact ? 'px-4 overflow-x-auto hide-scrollbar' : 'flex-wrap px-[18px]'">
            <h2 class="mr-3 text-[17px] font-bold shrink-0">支出明細</h2>
            <button
              v-for="c in chips" :key="c.id" type="button"
              class="h-[34px] px-3 rounded-full text-[13px] shrink-0 whitespace-nowrap"
              :class="filter === c.id ? 'bg-[#2E2C29] text-white' : 'bg-white border border-[#E5DFCE]'"
              :aria-pressed="filter === c.id"
              @click="filter = c.id"
            >{{ c.name }}</button>
          </div>
          <ul v-if="compact && rows.length" class="divide-y divide-[#F4F0E6]">
            <li v-for="row in rows" :key="row.exp.id || row.idx">
              <button type="button" data-expense-row class="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[#FBF8EF]" @click="emit('edit', row.exp, row.idx)">
                <span class="shrink-0 w-2.5 h-2.5 rounded-full" :style="{ background: categoryStyle(row.exp.category).pin }"></span>
                <span class="flex-1 min-w-0">
                  <span class="flex items-center gap-1.5 min-w-0"><span class="font-bold truncate">{{ row.exp.title }}</span><span v-if="isRefund(row.exp)" class="shrink-0 px-1.5 rounded bg-[#E3EEE1] text-[#1F5A3A] text-[11px] font-bold">退稅</span></span>
                  <span class="block text-xs text-[#6E695F] truncate">{{ shortDate(row.exp.date) }}・{{ nm(row.exp.payer) }} 付・{{ splitText(row.exp) }}</span>
                </span>
                <span class="shrink-0 font-bold tabular-nums">{{ money(row.exp) }}</span>
              </button>
            </li>
          </ul>
          <div :class="compact && rows.length ? 'hidden' : 'overflow-x-auto'">
            <table v-if="!compact" class="w-full border-collapse text-[15px]">
              <thead>
                <tr class="text-left text-[13px] text-[#6E695F]">
                  <th class="px-[18px] py-2.5 font-medium">日期</th>
                  <th class="px-2 py-2.5 font-medium">項目</th>
                  <th class="px-2 py-2.5 font-medium whitespace-nowrap">付款人</th>
                  <th class="px-2 py-2.5 font-medium">分攤</th>
                  <th class="px-[18px] py-2.5 font-medium text-right">金額</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in rows" :key="row.exp.id || row.idx"
                  data-expense-row
                  class="border-t border-[#F4F0E6] cursor-pointer hover:bg-[#FBF8EF]"
                  tabindex="0"
                  @click="emit('edit', row.exp, row.idx)"
                  @keydown.enter="emit('edit', row.exp, row.idx)"
                >
                  <td class="px-[18px] py-3 text-[#6E695F] whitespace-nowrap">{{ shortDate(row.exp.date) }}</td>
                  <td class="px-2 py-3">
                    <span class="flex items-center gap-2">
                      <span class="shrink-0 w-2.5 h-2.5 rounded-full" :style="{ background: categoryStyle(row.exp.category).pin }"></span>
                      <span class="font-bold">{{ row.exp.title }}</span><span v-if="isRefund(row.exp)" class="shrink-0 px-1.5 rounded bg-[#E3EEE1] text-[#1F5A3A] text-xs font-bold">退稅</span>
                    </span>
                  </td>
                  <td class="px-2 py-3 whitespace-nowrap">{{ nm(row.exp.payer) }}</td>
                  <td class="px-2 py-3 text-[#6E695F] min-w-[88px]">{{ splitText(row.exp) }}</td>
                  <td class="px-[18px] py-3 text-right font-bold tabular-nums whitespace-nowrap">{{ money(row.exp) }}</td>
                </tr>
              </tbody>
            </table>
            <div v-if="!rows.length" class="py-12 text-center text-[#6E695F]">
              <font-awesome-icon icon="fa-solid fa-receipt" class="text-4xl text-[#C9BF9F] mb-3" />
              <p class="font-bold">{{ expenses.length ? '這個分類還沒有支出' : '還沒有記帳' }}</p>
              <button v-if="!expenses.length" type="button" class="mt-3 h-11 px-6 rounded-full bg-[#2E2C29] text-white font-bold" @click="emit('add')">記第一筆</button>
            </div>
          </div>
        </section>

        <div class="flex flex-col gap-4">
          <RefundCard v-if="showRefund" @open="refundOpen = true" />
          <BudgetCard v-if="store.canEditTrip || hasBudget(store.settings.budget)" />

          <section v-if="byCategory.length" class="rounded-[20px] bg-white border border-[#EEE8D8] px-5 py-[18px]">
            <h2 class="mb-3.5 text-[17px] font-bold">分類占比</h2>
            <div class="flex gap-[18px] items-center">
              <div class="shrink-0 w-[150px] h-[150px] rounded-full flex items-center justify-center" :style="{ background: donut }" role="img" :aria-label="`最多的分類是${byCategory[0]?.name}`">
                <div class="w-24 h-24 rounded-full bg-white flex flex-col items-center justify-center">
                  <span class="text-xs text-[#6E695F]">最多</span>
                  <span class="text-base font-black">{{ byCategory[0]?.name }}</span>
                </div>
              </div>
              <div class="flex-1 min-w-0 flex flex-col gap-2">
                <div v-for="c in byCategory" :key="c.id" class="flex items-center gap-2 text-sm">
                  <span class="shrink-0 w-2.5 h-2.5 rounded-full" :style="{ background: c.color }"></span>
                  <span class="flex-1 truncate">{{ c.name }}</span>
                  <span class="tabular-nums text-[#55504A]">{{ c.pct }}%</span>
                </div>
              </div>
            </div>
          </section>

          <section class="rounded-[20px] bg-[#2E2C29] text-white px-5 py-[18px]" data-test="settlement">
            <div class="mb-3 flex items-center gap-2">
              <h2 class="flex-1 text-[17px] font-bold flex items-center gap-2">
                <font-awesome-icon :icon="locked ? 'fa-solid fa-lock' : 'fa-solid fa-hand-holding-dollar'" />{{ locked ? '結算' : '結算預覽' }}
              </h2>
              <button type="button" class="h-8 px-3 rounded-full bg-white/10 text-[13px] font-bold hover:bg-white/20" data-test="open-accounts" @click="accountsOpen = true">
                <font-awesome-icon icon="fa-solid fa-building-columns" class="mr-1" />收款帳號
              </button>
            </div>

            <p v-if="lock && syncState.heldExpenses" class="mb-3 rounded-[14px] bg-[#F3D06B] text-[#2E2C29] px-3.5 py-2.5 text-[13px] font-bold" data-test="settle-held">這台裝置有 {{ syncState.heldExpenses }} 筆記帳的修改沒算進這次結算。取消結算就會自動上傳，再結算一次。</p>
            <!-- 已結算：記帳鎖住，逐筆轉帳、標記已轉帳 -->
            <template v-if="lock">
              <div class="mb-3 rounded-[14px] bg-white/5 px-3.5 py-2.5 text-[13px] text-[#D7D2C6] flex items-center gap-2" data-test="settle-locked">
                <span class="flex-1 min-w-0">{{ lockedText }}，記帳已鎖住。</span>
                <template v-if="store.canEditExpenses">
                  <template v-if="confirming === 'unlock'">
                    <button type="button" class="h-8 px-3 rounded-full bg-white/15 font-bold" @click="confirming = ''">不用</button>
                    <button type="button" class="h-8 px-3 rounded-full bg-[#E6B422] text-[#2E2C29] font-bold" data-test="settle-unlock-confirm" @click="doUnlock">確定取消</button>
                  </template>
                  <button v-else type="button" class="h-8 px-3 rounded-full bg-white/10 font-bold hover:bg-white/20 shrink-0" data-test="settle-unlock" @click="confirming = 'unlock'">取消結算</button>
                </template>
              </div>
              <p v-if="confirming === 'unlock'" class="-mt-1 mb-3 text-xs text-[#D7D2C6]">取消後可以再改記帳，已轉帳的勾選會清掉，改完再按一次「結算」。</p>
              <div v-if="lockTransfers.length" class="flex flex-col gap-2">
                <div v-for="(t, i) in lockTransfers" :key="i" class="rounded-[14px] p-3.5" :class="isPaid(i) ? 'bg-white/5' : 'bg-white/10'" :data-test="`transfer-${i}`">
                  <div class="flex items-center gap-3">
                    <span class="w-10 h-10 shrink-0 rounded-full font-black flex items-center justify-center" :class="isPaid(i) ? 'bg-[#8BC34A] text-white' : 'bg-[#E6B422] text-[#2E2C29]'">
                      <font-awesome-icon v-if="isPaid(i)" icon="fa-solid fa-check" />
                      <template v-else>{{ nm(t.from).slice(0, 1) }}</template>
                    </span>
                    <span class="flex-1 min-w-0 text-[15px] truncate" :class="isPaid(i) ? 'text-[#D7D2C6]' : ''">{{ nm(t.from) }} → {{ nm(t.to) }}</span>
                    <span class="text-right">
                      <span class="block text-xl font-black tabular-nums" :class="isPaid(i) ? 'text-[#D7D2C6] line-through decoration-1' : ''">{{ lockMoney(t.amount) }}</span>
                      <span v-if="lockTwdRate && !isPaid(i)" class="block text-xs text-[#D7D2C6] tabular-nums">≈ NT$ {{ Math.round(t.amount * lockTwdRate).toLocaleString() }}</span>
                    </span>
                  </div>
                  <div v-if="isPaid(i)" class="mt-2 flex items-center gap-2 text-[13px] text-[#D7D2C6]" :data-test="`transfer-paid-${i}`">
                    <span class="flex-1">已轉帳・{{ paidDate(i) }}</span>
                    <button v-if="store.hasExpenseRole" type="button" class="underline" :data-test="`transfer-unpaid-${i}`" @click="togglePaid(i, false)">復原</button>
                  </div>
                  <template v-else>
                    <!-- 收款人有多組帳號：下拉選；預設用跟付款人同一家銀行的 -->
                    <label v-if="accountsOf(t.to).length > 1" class="mt-2.5 flex items-center gap-2 text-[13px] text-[#D7D2C6]">
                      <span class="shrink-0">轉到</span>
                      <select
                        :value="chosenIndex(t)"
                        class="flex-1 min-w-0 h-9 px-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-[13px] font-bold"
                        :aria-label="`${nm(t.to)} 的收款帳號`"
                        :data-test="`transfer-acc-${i}`"
                        @change="chosen[transferKey(t)] = Number(($event.target as HTMLSelectElement).value)"
                      >
                        <option v-for="(acc, k) in accountsOf(t.to)" :key="k" :value="k" class="text-[#2E2C29]">{{ accountLabel(acc) }}{{ sameBankIndex(t) === k ? '（同銀行）' : '' }}</option>
                      </select>
                    </label>
                    <div v-if="accFor(t)" class="mt-2 text-[13px] text-[#D7D2C6] tabular-nums truncate" :data-test="`transfer-account-${i}`">
                      {{ [accFor(t)?.bank, accFor(t)?.account].filter(Boolean).join(' ') }}<span v-if="accFor(t)?.note">・{{ accFor(t)?.note }}</span>
                    </div>
                    <div class="mt-2.5 flex flex-wrap gap-2">
                      <button v-if="accFor(t)?.account" type="button" class="h-9 px-3 rounded-full bg-white/15 text-[13px] font-bold hover:bg-white/25" @click="copy(accFor(t)?.account || '', '帳號')">
                        <font-awesome-icon icon="fa-regular fa-copy" class="mr-1" />複製帳號
                      </button>
                      <button type="button" class="h-9 px-3 rounded-full bg-white/15 text-[13px] font-bold hover:bg-white/25" @click="copy(String(t.amount), '金額')">
                        <font-awesome-icon icon="fa-regular fa-copy" class="mr-1" />複製金額
                      </button>
                      <button v-if="canBuildTwqr(accFor(t)?.bank, accFor(t)?.account)" type="button" class="h-9 px-3 rounded-full bg-white text-[#2E2C29] text-[13px] font-bold" :data-test="`transfer-qr-${i}`" @click="qrIndex = i">
                        <font-awesome-icon icon="fa-solid fa-qrcode" class="mr-1" />轉帳 QR
                      </button>
                      <button type="button" class="h-9 px-3 rounded-full bg-white/15 text-[13px] font-bold hover:bg-white/25" :data-test="`transfer-go-${i}`" @click="quickTransfer(t)">
                        <font-awesome-icon icon="fa-solid fa-paper-plane" class="mr-1" />{{ safeLink(accFor(t)?.payLink) ? '開啟付款' : '傳給對方' }}
                      </button>
                      <button v-if="store.hasExpenseRole" type="button" class="h-9 px-3 rounded-full bg-[#E6B422] text-[#2E2C29] text-[13px] font-bold" :data-test="`transfer-done-${i}`" @click="togglePaid(i, true)">
                        <font-awesome-icon icon="fa-solid fa-check" class="mr-1" />已轉帳
                      </button>
                    </div>
                    <p v-if="disputed.has(t.to)" class="mt-2 text-xs text-[#F3D06B]" :data-test="`transfer-disputed-${i}`">有兩個帳號都選了「我是{{ nm(t.to) }}」，先不顯示收款帳號。請先當面問本人，再到「設定 → 成員與邀請」改正。</p>
                    <p v-else-if="!accFor(t)" class="mt-2 text-xs text-[#D7D2C6]">{{ nm(t.to) }} 還沒填收款帳號，點右上角「收款帳號」就能加。</p>
                  </template>
                </div>
              </div>
              <p v-if="allPaid" class="mt-3 text-sm text-[#D7D2C6]" data-test="settle-all-paid">{{ lockTransfers.length ? '都轉完了，結清了 🎉' : '沒有需要轉帳的款項 🎉' }}</p>
            </template>

            <!-- 還沒結算：只是預覽 -->
            <template v-else>
              <div v-if="settlement.transfers.length" class="flex flex-col gap-2">
                <div v-for="(t, i) in settlement.transfers" :key="`${t.from}-${t.to}-${i}`" class="rounded-[14px] bg-white/10 px-3.5 py-3 flex items-center gap-3" :data-test="`preview-${i}`">
                  <span class="w-9 h-9 shrink-0 rounded-full bg-white/15 font-black flex items-center justify-center">{{ nm(t.from).slice(0, 1) }}</span>
                  <span class="flex-1 min-w-0 text-[15px] truncate">{{ nm(t.from) }} → {{ nm(t.to) }}</span>
                  <span class="text-right">
                    <span class="block text-lg font-black tabular-nums">{{ yen(t.amount) }}</span>
                    <span v-if="twdRate" class="block text-xs text-[#D7D2C6] tabular-nums">≈ NT$ {{ Math.round(t.amount * twdRate).toLocaleString() }}</span>
                  </span>
                </div>
              </div>
              <p v-else class="text-sm text-[#D7D2C6] py-1">{{ settledRows.length ? '都結清了 🎉' : '目前沒有需要結算的款項' }}</p>
              <div v-if="settlement.transfers.length" class="mt-3">
                <p class="text-xs leading-relaxed text-[#D7D2C6]">這是依目前記帳算出的預覽。{{ store.isArchived ? '這趟已經封存，要結算請先解除封存。' : '大家都記完後按「結算」，記帳會鎖住，才能開始轉帳、標記已轉帳。' }}</p>
                <template v-if="store.canEditExpenses">
                  <div v-if="confirming === 'lock'" class="mt-2.5 flex items-center gap-2">
                    <span class="flex-1 text-[13px] font-bold">結算後記帳會鎖住，確定？</span>
                    <button type="button" class="h-9 px-3 rounded-full bg-white/15 text-[13px] font-bold" @click="confirming = ''">再等等</button>
                    <button type="button" class="h-9 px-4 rounded-full bg-[#E6B422] text-[#2E2C29] text-[13px] font-bold" data-test="settle-lock-confirm" @click="doLock">確定結算</button>
                  </div>
                  <button v-else type="button" class="mt-2.5 w-full h-10 rounded-full bg-[#E6B422] text-[#2E2C29] text-sm font-bold" data-test="settle-lock" @click="confirming = 'lock'">
                    <font-awesome-icon icon="fa-solid fa-lock" class="mr-1" />結算
                  </button>
                </template>
              </div>
              <!-- 舊版「已轉帳」會記成一筆還款紀錄；保留顯示與復原 -->
              <div v-if="settledRows.length" class="mt-3 border-t border-white/10 pt-3">
                <div class="mb-1.5 text-[13px] text-[#D7D2C6]">已轉帳</div>
                <div v-for="row in settledRows" :key="row.exp.id" class="flex items-center gap-2 py-1 text-sm" :data-test="`settled-${row.exp.id}`">
                  <font-awesome-icon icon="fa-solid fa-circle-check" class="text-[#8BC34A]" />
                  <span class="flex-1 min-w-0 truncate">{{ nm(row.exp.payer) }} → {{ nm(row.exp.split[0]) }}・{{ shortDate(row.exp.date) }}</span>
                  <span class="tabular-nums">{{ money(row.exp) }}</span>
                  <button v-if="store.canEditExpenses" type="button" class="ml-1 text-xs text-[#D7D2C6] underline" @click="undoSettled(row.exp)">復原</button>
                </div>
              </div>
            </template>
          </section>
        </div>
      </div>
    </div>
    <RefundSheet :isOpen="refundOpen" @close="refundOpen = false" />
    <PaymentAccountsModal :isOpen="accountsOpen" :travelers="travelers" @close="accountsOpen = false" />
    <TransferQrModal
      :isOpen="!!qrTransfer"
      :to="qrTransfer ? nm(qrTransfer.to) : ''"
      :bank="qrTransfer ? accFor(qrTransfer)?.bank : ''"
      :account="qrTransfer ? accFor(qrTransfer)?.account : ''"
      :amountTwd="qrTransfer ? lockToTwd(qrTransfer.amount) : 0"
      @close="qrIndex = -1"
      @done="togglePaid(qrIndex, true); qrIndex = -1"
    />
  </div>
</template>

<script setup lang="ts">
import ScopeMark from '../scope/ScopeMark.vue'
import { openAiSnap } from '../../composables/useAiSnap'
import { useAiAvailable } from '../../composables/useAiAvailable'
import { computed, reactive, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useTripStore } from '../../stores/trip'
import type { Expense, PaymentAccount } from '../../stores/types'
import { calculateSettlement, expensesInCurrency, isSettlement, moneyText, spendingOnly, transferText, type SettlementTransfer } from '../../utils/settlementUtil'
import { useNotificationStore } from '../../stores/notification'
import PaymentAccountsModal from './PaymentAccountsModal.vue'
import { useTravelerLinks } from '../../composables/useTravelerLinks'
import { toAccountList, pickAccount, accountLabel } from '../../utils/payment'
import TransferQrModal from './TransferQrModal.vue'
import { lockSettlement, NotReady, setTransferPaid, unlockSettlement } from '../../services/settlement'
import { syncState } from '../../services/cloudSync'
import { canBuildTwqr } from '../../utils/twqr'
import { convertAmount } from '../../utils/eventForm'
import { categoryStyle } from './categoryStyle'
import BudgetCard from '../budget/BudgetCard.vue'
import { hasBudget } from '../../utils/budget'
import ExpenseClashCard from './ExpenseClashCard.vue'
import RefundCard from '../refund/RefundCard.vue'
import RefundSheet from '../refund/RefundSheet.vue'
import { isRefund } from '../../utils/taxRefund'

withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })
const statsOpen = ref(false)

const emit = defineEmits<{
  (e: 'add'): void
  (e: 'edit', exp: Expense, idx: number): void
}>()

const store = useTripStore()
const aiAvailable = useAiAvailable()
const { expenses, travelers } = storeToRefs(store)

// 所有統計換算成預設幣別（原本固定當成日圓，台幣記帳會直接相加）
const base = computed(() => (store.currencies[store.settings.currency] ? store.settings.currency : 'JPY'))
const yen = (n: number) => (store.currencies[base.value]?.symbol || '¥') + moneyText(n, base.value)
/** 單筆記帳用自己的幣別顯示 */
const money = (e: Expense) => (store.currencies[e.currency || 'JPY']?.symbol || `${e.currency} `) + moneyText(e.amount, e.currency || 'JPY')
/** 換算成預設幣別（含還款紀錄，結算用） */
const allInBase = computed(() => expensesInCurrency(expenses.value, base.value, store.currencies))
/** 只算真正的花費（統計用，不含「A 轉帳給 B」） */
const inBase = computed(() => spendingOnly(allInBase.value))
const shortDate = (d: string) => (d || '').replace(/^\d{4}[-/]/, '').replace('-', '/')
const twdRate = computed(() => (store.currencies['TWD'] && base.value !== 'TWD' ? convertAmount(1, base.value, 'TWD', store.currencies) : 0))
/** 旅伴 ID → 顯示名稱 */
const { byTraveler, disputed, myTraveler } = useTravelerLinks()
const nm = (id: string) => store.nameOf(id)
const me = computed(() => myTraveler.value || travelers.value[0] || '我')

const total = computed(() => inBase.value.reduce((s, e) => s + (e.amount || 0), 0))
const paidByMe = computed(() => inBase.value.filter((e) => e.payer === me.value).reduce((s, e) => s + (e.amount || 0), 0))
const dayCount = computed(() => new Set(spendingOnly(expenses.value).map((e) => e.date).filter(Boolean)).size)

const categoryName = (id: string) => store.categories.find((c) => c.id === id)?.name || id || '其他'

const byCategory = computed(() => {
  const sums: Record<string, number> = {}
  inBase.value.forEach((e) => { sums[e.category] = (sums[e.category] || 0) + (e.amount || 0) })
  const t = total.value || 1
  return Object.entries(sums)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id, v]) => ({ id, name: categoryName(id), value: v, pct: Math.round((v / t) * 100), color: categoryStyle(id).pin }))
})

const donut = computed(() => {
  const t = total.value || 1
  let acc = 0
  const stops = byCategory.value.map((c) => {
    const start = acc
    acc += (c.value / t) * 100
    return `${c.color} ${start.toFixed(1)}% ${acc.toFixed(1)}%`
  })
  return stops.length ? `conic-gradient(${stops.join(',')})` : '#EFEADC'
})

const filter = ref('all')
const chips = computed(() => [
  { id: 'all', name: '全部' },
  ...byCategory.value.map((c) => ({ id: c.id, name: c.name })),
])

const rows = computed(() => expenses.value
  .map((exp, idx) => ({ exp, idx }))
  .filter(({ exp }) => !isSettlement(exp))
  .filter(({ exp }) => filter.value === 'all' || exp.category === filter.value))

const splitText = (e: Expense) => {
  const people = e.splitMethod === 'average' ? (e.involved || []) : Object.keys(e.customShares || {})
  if (!people.length) return '—'
  if (people.length === 1) return people[0] === e.payer ? `只算${nm(people[0])}` : nm(people[0])
  if (people.length === travelers.value.length) return e.splitMethod === 'average' ? `${people.length} 人平分` : `${people.length} 人分攤`
  return people.map(nm).join('、')
}

const settlement = computed(() => calculateSettlement(allInBase.value, travelers.value, base.value))

// --- 收款帳號、快速轉帳、標記已轉帳 ---
const notify = useNotificationStore()
const accountsOpen = ref(false)
/** 綁定帳號的旅伴用本人在「設定 → 信用卡與收款帳號」填的；沒綁定或本人沒填才用這趟行程代填的 */
const accountsOf = (name: string): PaymentAccount[] => {
  // 兩個帳號都說自己是這位旅伴：不知道哪個帳號才對，都不顯示
  if (disputed.value.has(name)) return []
  const own = byTraveler.value[name]?.payments || []
  return own.length ? own : toAccountList(store.settings.paymentAccounts?.[name])
}
/** 每筆轉帳選了哪一組收款帳號（沒選就用預設：跟付款人同一家銀行的，否則第一組） */
const chosen = reactive<Record<string, number>>({})
const transferKey = (t: SettlementTransfer) => `${t.from}→${t.to}`
const sameBankIndex = (t: SettlementTransfer) => {
  const p = pickAccount(accountsOf(t.to), accountsOf(t.from))
  return p.sameBank ? p.index : -1
}
const chosenIndex = (t: SettlementTransfer) => {
  const list = accountsOf(t.to)
  const c = chosen[transferKey(t)]
  return c !== undefined && c < list.length ? c : pickAccount(list, accountsOf(t.from)).index
}
const accFor = (t: SettlementTransfer): PaymentAccount | undefined => accountsOf(t.to)[chosenIndex(t)]
/** 只開 http(s) 連結，避免 javascript: 之類的網址 */
const safeLink = (url?: string) => (url && /^https?:\/\//i.test(url.trim()) ? url.trim() : '')
const settledRows = computed(() => expenses.value
  .map((exp, idx) => ({ exp, idx }))
  .filter(({ exp }) => isSettlement(exp))
  .reverse())

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text)
    notify.add(`已複製${what}`, 'success', 2000)
  } catch {
    notify.add('無法複製，請手動選取', 'error', 3000)
  }
}

/** 有付款連結就打開；沒有就用系統分享（手機可直接傳 LINE），不支援時複製文字 */
async function quickTransfer(t: SettlementTransfer) {
  const acc = accFor(t)
  const link = safeLink(acc?.payLink)
  if (link) {
    if (acc?.account) await navigator.clipboard?.writeText(acc.account).catch(() => {})
    window.open(link, '_blank', 'noopener')
    return
  }
  const text = transferText(t, lockMoney(t.amount), acc, nm)
  if (typeof navigator.share === 'function') {
    try { await navigator.share({ title: '旅費結算', text }); return } catch (e) {
      if ((e as Error)?.name === 'AbortError') return
    }
  }
  await copy(text, '轉帳資訊')
}


// --- 結算鎖定 ---
const lock = computed(() => store.settlement)
const locked = computed(() => !!lock.value)

// ---- 日本退稅 ----
const refundOpen = ref(false)
const showRefund = computed(() => store.destination.id === 'jp' || store.expenses.some(isRefund))
const lockTransfers = computed<SettlementTransfer[]>(() => (lock.value?.transfers || []).map(t => ({ from: t.from, to: t.to, amount: t.amount })))
const lockCurrency = computed(() => lock.value?.currency || base.value)
const lockMoney = (n: number) => (store.currencies[lockCurrency.value]?.symbol || '') + moneyText(n, lockCurrency.value)
const lockTwdRate = computed(() => (store.currencies['TWD'] && lockCurrency.value !== 'TWD' ? convertAmount(1, lockCurrency.value, 'TWD', store.currencies) : 0))
const lockToTwd = (n: number) => (lockCurrency.value === 'TWD' ? Math.round(n) : lockTwdRate.value ? Math.round(n * lockTwdRate.value) : 0)
const isPaid = (i: number) => !!lock.value?.paid?.[String(i)]
const allPaid = computed(() => locked.value && lockTransfers.value.every((_, i) => isPaid(i)))
const fmtDate = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
const paidDate = (i: number) => fmtDate(lock.value?.paid?.[String(i)]?.at)
const lockedText = computed(() => `已於 ${fmtDate(lock.value?.lockedAt)} 結算`)
const confirming = ref<'' | 'lock' | 'unlock'>('')
const qrIndex = ref(-1)
const qrTransfer = computed(() => lockTransfers.value[qrIndex.value] || null)

async function doLock() {
  confirming.value = ''
  try {
    if (await lockSettlement(settlement.value.transfers, base.value)) notify.add('已結算，記帳已鎖住', 'success', 2500)
  } catch (e) {
    console.warn('結算失敗', e)
    notify.add(e instanceof NotReady ? e.message : '結算失敗，請稍後再試', 'error', 3000)
  }
}
async function doUnlock() {
  confirming.value = ''
  try {
    if (await unlockSettlement()) notify.add('已取消結算，可以再改記帳', 'success', 2500)
  } catch (e) {
    console.warn('取消結算失敗', e)
    notify.add(e instanceof NotReady ? e.message : '取消結算失敗，請稍後再試', 'error', 3000)
  }
}
async function togglePaid(i: number, paid: boolean) {
  if (i < 0) return
  const t = lockTransfers.value[i]
  try {
    if (await setTransferPaid(i, paid) && paid && t) notify.add(`已記錄 ${nm(t.from)} 轉帳給 ${nm(t.to)} ${lockMoney(t.amount)}`, 'success', 3000)
  } catch (e) {
    console.warn('標記已轉帳失敗', e)
    notify.add('儲存失敗，請稍後再試', 'error', 3000)
  }
}

function undoSettled(exp: Expense) {
  store.removeExpenseById(exp.id, expenses.value.indexOf(exp))
}
</script>
