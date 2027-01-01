<template>
  <div class="space-y-5">
    <div v-if="!auth.configured || !auth.user" class="rounded-2xl bg-[#F3E7CA] p-4 text-sm leading-relaxed text-jp-dark">
      <div class="font-bold mb-1">先登入才能和旅伴共用</div>
      到「帳號與同步」用 Google 登入，並把行程上傳到雲端後，就能產生邀請連結給旅伴。
    </div>

    <div v-else-if="!activeTrip?.cloud" class="rounded-2xl bg-[#F3E7CA] p-4 text-sm leading-relaxed text-jp-dark space-y-3">
      <div>
        <div class="font-bold mb-1">這個行程只在這台裝置</div>
        上傳到雲端後，才能邀請旅伴一起看、一起編輯或記帳。
      </div>
      <button
        type="button"
        class="w-full py-2.5 rounded-xl bg-jp-dark text-white font-bold text-sm disabled:opacity-50"
        :disabled="busy"
        @click="upload"
      >
        {{ busy ? '上傳中…' : '上傳這個行程到雲端' }}
      </button>
    </div>

    <template v-else>
      <!-- 成員 -->
      <section class="space-y-2">
        <h4 class="text-sm font-bold text-jp-dark">成員（{{ members.length }}）</h4>
        <div v-if="!members.length" class="text-sm text-gray-400">讀取中…</div>
        <div
          v-for="m in members"
          :key="m.uid"
          class="rounded-2xl border border-gray-100 p-3 space-y-2"
          data-test="member-row"
        >
          <div class="flex items-center gap-3">
            <img v-if="m.photoURL" :src="m.photoURL" alt="" referrerpolicy="no-referrer" class="w-9 h-9 rounded-full object-cover shrink-0" />
            <div v-else class="w-9 h-9 rounded-full bg-[#5B84B1] text-white font-bold flex items-center justify-center shrink-0">{{ m.name.slice(0, 1) }}</div>
            <div class="min-w-0 flex-1">
              <div class="font-bold text-sm text-jp-dark truncate">
                {{ m.name }}<span v-if="m.uid === auth.user.uid" class="text-gray-400 font-normal">（你）</span>
              </div>
              <div class="text-[11px] text-gray-500">{{ describe(m) }}</div>
            </div>
            <button
              v-if="isOwner && m.role !== 'owner'"
              type="button"
              class="text-gray-300 hover:text-[#C2363B] w-8 h-8 flex items-center justify-center shrink-0"
              aria-label="移除成員"
              @click="confirmRemove(m)"
            >
              <font-awesome-icon icon="fa-solid fa-user-minus" class="text-sm" />
            </button>
          </div>
          <label v-if="canSetTraveler(m)" class="flex items-center gap-2 text-xs text-gray-500">
            <span class="shrink-0">{{ m.uid === auth.user.uid ? '我是旅伴' : '旅伴' }}</span>
            <select
              class="flex-1 min-w-0 px-2 py-1.5 rounded-lg border bg-white text-jp-dark font-bold text-xs"
              :class="m.traveler ? 'border-gray-200' : 'border-[#E6B422]'"
              :value="m.traveler && tripStore.travelers.includes(m.traveler) ? m.traveler : ''"
              :disabled="busy || !!activeTrip.archivedAt"
              :data-test="`traveler-select-${m.uid}`"
              @change="pickTraveler(m, ($event.target as HTMLSelectElement).value)"
            >
              <option value="">還沒選</option>
              <option v-for="t in travelers" :key="t.id" :value="t.id" :disabled="!!takenBy(t.id, m.uid)">
                {{ t.name }}{{ takenBy(t.id, m.uid) ? `（${takenBy(t.id, m.uid)}）` : '' }}
              </option>
              <option v-if="m.uid === auth.user.uid && !travelers.some(t => t.name === m.name)" :value="NEW_SELF">＋ 用「{{ m.name }}」新增一位</option>
            </select>
          </label>
          <div v-else-if="m.traveler" class="text-xs text-gray-500">旅伴：<span class="font-bold text-jp-dark">{{ tripStore.nameOf(m.traveler) }}</span></div>
          <div v-if="isOwner && m.role !== 'owner'" class="flex gap-2">
            <label class="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer has-[:disabled]:opacity-50 has-[:disabled]:cursor-default" :class="m.canEdit ? 'bg-[#F3E7CA] text-jp-dark' : 'bg-gray-50 text-gray-400'">
              <input type="checkbox" class="w-4 h-4 accent-[#E6B422]" :checked="m.canEdit" :disabled="!!activeTrip.archivedAt" @change="setPerm(m, 'canEdit', ($event.target as HTMLInputElement).checked)" />
              可編輯行程
            </label>
            <label class="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer has-[:disabled]:opacity-50 has-[:disabled]:cursor-default" :class="m.canExpense ? 'bg-[#F3E7CA] text-jp-dark' : 'bg-gray-50 text-gray-400'">
              <input type="checkbox" class="w-4 h-4 accent-[#E6B422]" :checked="m.canExpense" :disabled="!!activeTrip.archivedAt" @change="setPerm(m, 'canExpense', ($event.target as HTMLInputElement).checked)" />
              可記帳
            </label>
          </div>
        </div>
      </section>

      <!-- 封存後不能邀請、改權限；移除和退出照樣可以 -->
      <section v-if="isOwner && activeTrip.archivedAt" class="rounded-2xl bg-[#F3E7CA] p-4 text-sm leading-relaxed text-jp-dark" data-test="members-archived">
        這趟已經封存，不能邀請旅伴或改權限，之前產生的連結也先不能用。
        <button type="button" class="block mt-2 h-11 px-4 rounded-xl bg-white border border-[#E5DFCE] font-bold" @click="openArchive(activeTrip.id)">解除封存</button>
      </section>
      <!-- 擁有者：邀請 -->
      <section v-else-if="isOwner" class="rounded-2xl bg-gray-50 border border-gray-100 p-4 space-y-3">
        <h4 class="text-sm font-bold text-jp-dark">邀請旅伴</h4>
        <div class="flex gap-2">
          <label class="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl bg-white border text-xs font-bold cursor-pointer" :class="newCanEdit ? 'border-[#E6B422]' : 'border-gray-200 text-gray-400'">
            <input v-model="newCanEdit" type="checkbox" class="w-4 h-4 accent-[#E6B422]" data-test="invite-can-edit" />
            可編輯行程
          </label>
          <label class="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl bg-white border text-xs font-bold cursor-pointer" :class="newCanExpense ? 'border-[#E6B422]' : 'border-gray-200 text-gray-400'">
            <input v-model="newCanExpense" type="checkbox" class="w-4 h-4 accent-[#E6B422]" data-test="invite-can-expense" />
            可記帳
          </label>
        </div>
        <div class="flex items-center gap-2 text-xs text-gray-500">
          <span>連結有效</span>
          <select v-model.number="newDays" class="px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-jp-dark font-bold">
            <option :value="1">1 天</option>
            <option :value="7">7 天</option>
            <option :value="30">30 天</option>
          </select>
          <span class="ml-auto">{{ permText(newCanEdit, newCanExpense) }}</span>
        </div>
        <label class="flex items-start gap-2 px-3 py-2 rounded-xl bg-white border cursor-pointer" :class="newOffline ? 'border-[#E6B422]' : 'border-gray-200'">
          <input v-model="newOffline" type="checkbox" class="mt-0.5 w-4 h-4 shrink-0 accent-[#E6B422]" data-test="invite-offline" />
          <span class="text-xs leading-relaxed"><b class="text-jp-dark">不登入也能拿離線版</b><span class="block text-gray-500">對方拿到一份自己的，之後不會同步。會有日期、每天的站、交通和票價、住宿、攻略；不會有備註、旅伴、花費、每站估的金額、確認碼、清單。拿走後收不回來。</span></span>
        </label>
        <button
          type="button"
          class="w-full py-2.5 rounded-xl bg-jp-dark text-white font-bold text-sm disabled:opacity-50"
          :disabled="busy"
          data-test="create-invite"
          @click="create"
        >
          {{ busy ? '產生中…' : '產生邀請連結' }}
        </button>

        <div v-if="activeInvites.length" class="space-y-2 pt-1">
          <div class="text-xs font-bold text-gray-500">已產生的連結</div>
          <div v-for="inv in activeInvites" :key="inv.code" class="rounded-xl bg-white border border-gray-100 p-3 space-y-2">
            <div class="flex items-center gap-2 text-xs">
              <span class="font-bold text-jp-dark">{{ permText(inv.canEdit, inv.canExpense) }}{{ inv.offline ? '・可拿離線版' : '' }}</span>
              <span class="ml-auto" :class="stateOf(inv) === 'ok' ? 'text-[#5E7A3E]' : 'text-gray-400'">{{ stateLabel(inv) }}</span>
            </div>
            <div v-if="stateOf(inv) === 'ok'" class="flex gap-2">
              <button type="button" class="flex-1 py-2 rounded-lg bg-[#5B84B1] text-white text-xs font-bold" @click="share(inv)">
                {{ canShare ? '分享連結' : '複製連結' }}
              </button>
              <button v-if="canShare" type="button" class="px-3 py-2 rounded-lg border border-gray-200 text-xs font-bold text-gray-600" @click="copy(inv)">複製</button>
              <button type="button" class="px-3 py-2 rounded-lg border border-gray-200 text-xs font-bold text-gray-600" :aria-pressed="qrFor === inv.code" data-test="show-qr" @click="toggleQr(inv)">
                <font-awesome-icon icon="fa-solid fa-qrcode" />
              </button>
              <button type="button" class="px-3 py-2 rounded-lg border border-gray-200 text-xs font-bold text-[#C2363B]" @click="revoke(inv)">作廢</button>
            </div>
            <div v-if="qrFor === inv.code && qrDataUrl && stateOf(inv) === 'ok'" class="flex flex-col items-center gap-2 pt-1" data-test="invite-qr">
              <img :src="qrDataUrl" alt="邀請連結 QR Code" class="w-48 h-48 rounded-xl border border-gray-100 bg-white p-2" />
              <span class="text-[11px] text-gray-500">請旅伴用手機相機掃描加入</span>
            </div>
          </div>
        </div>
        <p class="text-xs leading-relaxed text-gray-400">拿到連結的人用 Google 登入後就會加入；有開離線版的，不登入也能拿一份。連結外流時按「作廢」，連結會被刪除、不能再用；已加入的人不受影響，可以在上面個別移除。過期的連結不會列出。</p>
      </section>

      <!-- 成員：自己的權限與退出 -->
      <section v-else class="space-y-3">
        <div class="rounded-2xl bg-[#F3E7CA] p-4 text-sm text-jp-dark">
          你在這個行程：<span class="font-bold">{{ permText(activeTrip.canEdit === true, activeTrip.canExpense === true) }}</span>
          <div class="text-xs text-gray-500 mt-1">權限由行程擁有者設定。</div>
        </div>
        <button
          type="button"
          class="w-full py-3 rounded-xl border border-[#C2363B]/40 text-[#C2363B] font-bold text-sm hover:bg-[#C2363B]/5 disabled:opacity-50"
          :disabled="busy"
          @click="confirmLeave"
        >
          退出這個行程
        </button>
      </section>
    </template>

    <!-- 說明 -->
    <details class="rounded-2xl border border-gray-100 bg-white p-4 text-sm text-gray-600 group" data-test="sharing-help">
      <summary class="font-bold text-jp-dark cursor-pointer list-none flex items-center gap-2">
        <font-awesome-icon icon="fa-solid fa-circle-question" class="text-[#5B84B1]" />
        雲端同步與共用行程怎麼運作？
      </summary>
      <div class="mt-3 space-y-3 leading-relaxed text-xs">
        <div>
          <div class="font-bold text-jp-dark">同步</div>
          用 Google 登入後，標示「雲端」的行程會在你所有裝置同步；沒網路時照常編輯，連上後自動上傳。「只在這台裝置」的行程不會上傳，可在「我的行程」按雲朵按鈕上傳或取消同步。
        </div>
        <div>
          <div class="font-bold text-jp-dark">邀請旅伴</div>
          擁有者在這裡選好權限與期限，按「產生邀請連結」後用 LINE 傳出去。旅伴打開連結、用 Google 登入，按「加入行程」就完成了。不想登入的，可以按「不登入，拿離線版」，之後想登入再加入。
        </div>
        <div>
          <div class="font-bold text-jp-dark">權限</div>
          「可編輯行程」可以改每天的行程、攻略、清單、票券與行程設定；「可記帳」可以新增、修改、刪除記帳；兩個都關就是只能檢視。擁有者隨時可以調整或移除成員。
        </div>
        <div>
          <div class="font-bold text-jp-dark">兩個人同時改</div>
          會合在一起，兩個人的修改都留下；同一格都改了才留後送出的，並告訴你旅伴填什麼。帳的金額都改了，會讓你選。大家的 App 都要是新版才有用。哪些旅伴看得到，看「設定 → 誰看得到」。
        </div>
        <div>
          <div class="font-bold text-jp-dark">退出與刪除</div>
          成員可以自己退出；擁有者刪除行程時，所有旅伴都會看不到。AI 金鑰只存在你自己的裝置，不會分享給旅伴。
        </div>
      </div>
    </details>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { withWait } from '../../composables/useWait'
import { useAuthStore } from '../../stores/auth'
import { useTripListStore } from '../../stores/tripList'
import { syncState, uploadLocalTrip, type MemberInfo } from '../../services/cloudSync'
import {
  createInvite, inviteLink, inviteState, leaveTrip, listInvites, removeMember, revokeInvite, updateMemberPerms,
  type InviteInfo
} from '../../services/members'
import { openArchive } from '../../services/archive'
import { useNotificationStore } from '../../stores/notification'
import { useTripStore } from '../../stores/trip'
import { setMemberTraveler } from '../../services/members'
import { ownerSelfId } from '../../utils/travelers'
import { useSettingsDialog } from './dialog'

const auth = useAuthStore()
const tripList = useTripListStore()
const notify = useNotificationStore()
const dialog = useSettingsDialog()

const activeTrip = computed(() => tripList.activeTrip)
const isOwner = computed(() => activeTrip.value?.role === 'owner')
const members = computed(() => (syncState.tripId === activeTrip.value?.id ? syncState.members : []))

const tripStore = useTripStore()
const travelers = computed(() => tripStore.travelerList)
const NEW_SELF = '__new_self__'

/** 自己可以選自己是哪位旅伴；擁有者可以幫每個人選 */
const canSetTraveler = (m: MemberInfo) => m.uid === auth.user?.uid || isOwner.value
/** 這個旅伴名字已經被別的帳號認領時，回傳那個人的名字 */
const takenBy = (t: string, uid: string) => members.value.find(x => x.uid !== uid && x.traveler === t)?.name
  || (t === ownerSelfId(travelers.value, members.value) && members.value.find(x => x.role === 'owner' && x.uid !== uid)?.name) || ''

const pickTraveler = (m: MemberInfo, value: string) => {
  const addNew = value === NEW_SELF
  void run(async () => {
    // 新旅伴會由雲端同步回來，不在本機另外改（沒有編輯權限的人本機改了也推不上去）
    await setMemberTraveler(activeTrip.value!.id, m.uid, addNew ? { newName: m.name } : { travelerId: value })
  }, '設定旅伴失敗', '正在儲存')
}

const busy = ref(false)
const newCanEdit = ref(true)
const newCanExpense = ref(true)
const newOffline = ref(true)
const newDays = ref(7)
const invites = ref<InviteInfo[]>([])
/** 只列還能用的連結；作廢的會刪掉，過期的不顯示 */
const activeInvites = computed(() => invites.value.filter(inv => inviteState(inv) === 'ok'))
const qrFor = ref('')
const qrDataUrl = ref('')

const showQr = async (inv: InviteInfo) => {
  qrFor.value = inv.code
  qrDataUrl.value = ''
  try {
    const QRCode = await import('qrcode')
    // 用 SVG 產生（不需要 canvas），放大也清楚
    const svg = await QRCode.toString(inviteLink(inv.code), { type: 'svg', margin: 1, color: { dark: '#2B2B2B', light: '#FFFFFF' } })
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    if (qrFor.value === inv.code) qrDataUrl.value = url
  } catch (e) {
    console.warn('產生 QR Code 失敗', e)
    qrFor.value = ''
  }
}
const toggleQr = (inv: InviteInfo) => {
  if (qrFor.value === inv.code) { qrFor.value = ''; return }
  void showQr(inv)
}
const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

const permText = (canEdit: boolean, canExpense: boolean) => {
  if (canEdit && canExpense) return '可編輯行程、可記帳'
  if (canEdit) return '可編輯行程，不能記帳'
  if (canExpense) return '只能記帳'
  return '只能檢視'
}
const describe = (m: MemberInfo) => (m.role === 'owner' ? '擁有者' : permText(m.canEdit, m.canExpense))
const stateOf = (inv: InviteInfo) => inviteState(inv)
const stateLabel = (inv: InviteInfo) => {
  const st = inviteState(inv)
  if (st === 'revoked') return '已作廢'
  if (st === 'expired') return '已過期'
  const d = new Date(inv.expiresAt)
  return `有效到 ${d.getMonth() + 1}/${d.getDate()}`
}

const loadInvites = async () => {
  if (!isOwner.value || !activeTrip.value?.cloud) { invites.value = []; return }
  try {
    invites.value = await listInvites(activeTrip.value.id)
  } catch (e) {
    console.warn('讀取邀請連結失敗', e)
  }
}
watch(() => [activeTrip.value?.id, isOwner.value, auth.user?.uid], loadInvites, { immediate: true })

/** title 有填就擋住整個畫面；不填的由 fn 自己決定哪一段要擋 */
const run = async (fn: () => Promise<void>, failMsg: string, title = '') => {
  busy.value = true
  try {
    await (title ? withWait(title, fn) : fn())
  } catch (e: any) {
    dialog.openAlert(failMsg + '：' + (e?.message || e))
  } finally {
    busy.value = false
  }
}

const upload = () => run(async () => {
  if (activeTrip.value) await uploadLocalTrip(activeTrip.value.id)
}, '上傳失敗', '正在上傳行程')

const create = () => run(async () => {
  // 只擋產生連結這一段，後面會打開手機的分享視窗
  const inv = await withWait('正在產生邀請連結', () => createInvite(activeTrip.value!.id, { canEdit: newCanEdit.value, canExpense: newCanExpense.value, days: newDays.value, offline: newOffline.value }))
  invites.value = [inv, ...invites.value]
  await showQr(inv)
  await share(inv)
}, '產生邀請連結失敗')

const copy = async (inv: InviteInfo) => {
  const link = inviteLink(inv.code)
  try {
    await navigator.clipboard.writeText(link)
    notify.add('已複製邀請連結', 'success')
  } catch {
    dialog.openAlert('請手動複製這個連結：\n' + link)
  }
}

const share = async (inv: InviteInfo) => {
  if (!canShare) return copy(inv)
  try {
    await navigator.share({
      title: `一起規劃「${inv.tripTitle}」`,
      text: `邀請你加入「阿琵出發」行程「${inv.tripTitle}」（${permText(inv.canEdit, inv.canExpense)}）`,
      url: inviteLink(inv.code)
    })
  } catch (e: any) {
    if (e?.name !== 'AbortError') await copy(inv)
  }
}

const revoke = (inv: InviteInfo) => {
  dialog.open('作廢邀請連結', '作廢後這個連結就不能再用來加入，已經加入的成員不受影響。確定要作廢嗎？', () => {
    void run(async () => {
      await revokeInvite(inv.code)
      invites.value = invites.value.filter(i => i.code !== inv.code)
      if (qrFor.value === inv.code) qrFor.value = ''
    }, '作廢失敗', '正在作廢連結')
  })
}

const setPerm = (m: MemberInfo, key: 'canEdit' | 'canExpense', value: boolean) => {
  void run(async () => {
    await updateMemberPerms(activeTrip.value!.id, m.uid, {
      canEdit: key === 'canEdit' ? value : m.canEdit,
      canExpense: key === 'canExpense' ? value : m.canExpense
    })
  }, '修改權限失敗', '正在儲存')
}

const confirmRemove = (m: MemberInfo) => {
  dialog.open('移除成員', `確定要把「${m.name}」移出這個行程嗎？對方的裝置上會看不到這個行程，之前拿到的邀請連結也不能再用。`, () => {
    void run(() => removeMember(activeTrip.value!.id, m.uid), '移除失敗', '正在移除成員')
  })
}

const confirmLeave = () => {
  const title = activeTrip.value?.title || ''
  dialog.open('退出行程', `確定要退出「${title}」嗎？退出後就看不到這個行程，你的旅行手札也會刪掉，需要擁有者重新邀請才能再加入。`, () => {
    void run(async () => {
      await leaveTrip(activeTrip.value!.id)
      notify.add(`已退出「${title}」`, 'success')
    }, '退出失敗', '正在退出行程')
  })
}
</script>
