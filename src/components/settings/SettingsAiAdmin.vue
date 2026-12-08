<template>
  <!-- 管理者：產生／作廢 AI 邀請碼、查看使用者與今天用量、調整個人上限或停用 -->
  <div class="mt-2 border-t border-purple-200 pt-3 space-y-3">
    <div class="flex items-center justify-between">
      <p class="text-xs font-bold text-purple-800">邀請碼管理（只有你看得到）</p>
      <button type="button" class="text-[11px] font-bold text-purple-700 underline disabled:opacity-50" :disabled="loading" @click="load">
        {{ loading ? '讀取中…' : '重新整理' }}
      </button>
    </div>
    <p v-if="error" class="text-[11px] text-red-600">{{ error }}</p>

    <form class="grid grid-cols-2 gap-2 text-[11px]" @submit.prevent="create">
      <label class="col-span-2 flex flex-col gap-1">
        <span class="text-purple-700">備註（給誰）</span>
        <input v-model="form.label" maxlength="60" class="p-2 rounded-lg bg-white border border-purple-200 text-sm outline-none" placeholder="例如：九州旅伴">
      </label>
      <label class="flex flex-col gap-1">
        <span class="text-purple-700">可用人數（0 = 不限）</span>
        <input v-model.number="form.maxUses" type="number" min="0" max="1000" class="p-2 rounded-lg bg-white border border-purple-200 text-sm outline-none">
      </label>
      <label class="flex flex-col gap-1">
        <span class="text-purple-700">幾天內有效（0 = 不過期）</span>
        <input v-model.number="form.expiresInDays" type="number" min="0" max="365" class="p-2 rounded-lg bg-white border border-purple-200 text-sm outline-none">
      </label>
      <label class="col-span-2 flex flex-col gap-1">
        <span class="text-purple-700">每人每天次數（空白 = 預設 {{ perUserLimit }} 次）</span>
        <input v-model="form.dailyLimit" type="number" min="0" max="1000" class="p-2 rounded-lg bg-white border border-purple-200 text-sm outline-none">
      </label>
      <button type="submit" class="col-span-2 h-9 rounded-lg bg-purple-600 text-white text-xs font-bold disabled:opacity-50" :disabled="creating">
        {{ creating ? '產生中…' : '產生邀請碼' }}
      </button>
    </form>
    <div v-if="newCode" class="rounded-lg bg-white border border-purple-300 p-2 flex items-center justify-between gap-2">
      <span class="font-mono text-base font-bold tracking-widest text-purple-800">{{ newCode }}</span>
      <div class="flex items-center gap-2">
        <button type="button" class="h-8 px-3 rounded-lg bg-purple-600 text-white text-[11px] font-bold flex items-center gap-1" data-test="ai-invite-share-new" @click="share(newCode)">
          <font-awesome-icon icon="fa-solid fa-share-nodes" />{{ shared === newCode ? sharedLabel : '分享邀請' }}
        </button>
        <button type="button" class="h-8 w-8 rounded-lg border border-purple-200 text-purple-700" aria-label="顯示 QR Code" :aria-pressed="qrFor === newCode" data-test="ai-invite-qr-new" @click="toggleQr(newCode)">
          <font-awesome-icon icon="fa-solid fa-qrcode" />
        </button>
      </div>
    </div>
    <div v-if="newCode && qrFor === newCode && qrDataUrl" class="flex flex-col items-center gap-1" data-test="ai-invite-qr">
      <img :src="qrDataUrl" alt="AI 邀請連結 QR Code" class="w-44 h-44 rounded-xl border border-purple-100 bg-white p-2" />
      <span class="text-[11px] text-purple-700">用手機相機掃描，登入後自動開通</span>
    </div>
    <p v-if="newCode" class="text-[11px] text-purple-700">分享的訊息裡有連結，對方點開、用 Google 登入就會自動開通，不用輸入邀請碼。</p>

    <div v-if="activeInvites.length" class="space-y-1">
      <p class="text-[11px] font-bold text-purple-700">可用的邀請碼</p>
      <div v-for="i in activeInvites" :key="i.code" class="rounded-lg bg-white border border-purple-100 p-2 text-[11px] flex items-center gap-2">
        <div class="flex-1 min-w-0">
          <p class="font-mono font-bold text-purple-800">{{ i.code }} <span class="font-sans font-normal text-gray-500">{{ i.label }}</span></p>
          <p class="text-gray-500">
            已用 {{ i.uses }}{{ i.maxUses ? ` / ${i.maxUses}` : '' }} 人
            · {{ i.expiresAt ? `到 ${fmtDate(i.expiresAt)}` : '不過期' }}
            · 每天 {{ i.dailyLimit ?? perUserLimit }} 次
          </p>
        </div>
        <button type="button" class="text-purple-700 font-bold" :data-test="`ai-invite-share-${i.code}`" @click="share(i.code)">{{ shared === i.code ? sharedLabel : '分享' }}</button>
        <button type="button" class="text-purple-700" aria-label="顯示 QR Code" :aria-pressed="qrFor === i.code" :data-test="`ai-invite-qr-${i.code}`" @click="toggleQr(i.code)"><font-awesome-icon icon="fa-solid fa-qrcode" /></button>
        <button type="button" class="text-red-600 font-bold" @click="revoke(i.code)">作廢</button>
      </div>
      <div v-for="i in activeInvites.filter(x => x.code === qrFor && x.code !== newCode && qrDataUrl)" :key="`qr-${i.code}`" class="flex flex-col items-center gap-1 py-1" data-test="ai-invite-qr">
        <img :src="qrDataUrl" :alt="`${i.code} 的邀請連結 QR Code`" class="w-44 h-44 rounded-xl border border-purple-100 bg-white p-2" />
        <span class="text-[11px] text-purple-700">{{ i.code }}・用手機相機掃描，登入後自動開通</span>
      </div>
    </div>
    <!-- 已作廢、已用完、已過期的邀請碼收在這裡 -->
    <div v-if="inactiveInvites.length" class="space-y-1">
      <button type="button" class="text-[11px] font-bold text-gray-500 flex items-center gap-1" :aria-expanded="showInactiveInvites" data-test="ai-invites-inactive-toggle" @click="showInactiveInvites = !showInactiveInvites">
        <font-awesome-icon :icon="showInactiveInvites ? 'fa-solid fa-chevron-down' : 'fa-solid fa-chevron-right'" class="text-[9px]" />
        已失效的邀請碼（{{ inactiveInvites.length }}）
      </button>
      <template v-if="showInactiveInvites">
        <div v-for="i in inactiveInvites" :key="i.code" class="rounded-lg bg-white border border-gray-100 p-2 text-[11px] flex items-center gap-2 opacity-60">
          <div class="flex-1 min-w-0">
            <p class="font-mono font-bold text-gray-600">{{ i.code }} <span class="font-sans font-normal text-gray-500">{{ i.label }}</span></p>
            <p class="text-gray-500">{{ inviteState(i) }} · 已用 {{ i.uses }}{{ i.maxUses ? ` / ${i.maxUses}` : '' }} 人</p>
          </div>
          <button v-if="!i.revoked" type="button" class="text-red-600 font-bold" @click="revoke(i.code)">作廢</button>
        </div>
      </template>
    </div>

    <div v-if="users.length" class="space-y-1">
      <p class="text-[11px] font-bold text-purple-700">已開通的人 · 今天全站 {{ total }} / {{ totalLimit }} 次</p>
      <div v-for="u in activeUsers" :key="u.uid" class="rounded-lg bg-white border border-purple-100 p-2 text-[11px] flex items-center gap-2">
        <div class="flex-1 min-w-0">
          <p class="font-bold text-gray-700 truncate">{{ u.name || u.email || u.uid }}</p>
          <p class="text-gray-500 truncate">{{ u.email }} · 今天 {{ u.usedToday }} / {{ u.dailyLimit ?? perUserLimit }} 次 · {{ u.code }}</p>
        </div>
        <button type="button" class="text-purple-700 font-bold" @click="editLimit(u)">上限</button>
        <button type="button" class="font-bold text-red-600" @click="toggleUser(u)">停用</button>
        <button type="button" class="font-bold text-gray-500" :data-test="`ai-user-delete-${u.uid}`" @click="removeUser(u)">刪除</button>
      </div>
      <!-- 已停用的人收在這裡 -->
      <template v-if="revokedUsers.length">
        <button type="button" class="text-[11px] font-bold text-gray-500 flex items-center gap-1" :aria-expanded="showRevokedUsers" data-test="ai-users-revoked-toggle" @click="showRevokedUsers = !showRevokedUsers">
          <font-awesome-icon :icon="showRevokedUsers ? 'fa-solid fa-chevron-down' : 'fa-solid fa-chevron-right'" class="text-[9px]" />
          已停用（{{ revokedUsers.length }}）
        </button>
        <template v-if="showRevokedUsers">
          <div v-for="u in revokedUsers" :key="u.uid" class="rounded-lg bg-white border border-gray-100 p-2 text-[11px] flex items-center gap-2 opacity-60">
            <div class="flex-1 min-w-0">
              <p class="font-bold text-gray-700 truncate">{{ u.name || u.email || u.uid }}</p>
              <p class="text-gray-500 truncate">{{ u.email }} · {{ u.code }}</p>
            </div>
            <button type="button" class="font-bold text-green-700" @click="toggleUser(u)">恢復</button>
            <button type="button" class="font-bold text-gray-500" @click="removeUser(u)">刪除</button>
          </div>
        </template>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { aiAdmin, type AiInvite, type AiUser } from '../../services/aiProxy'
import { buildAiInviteLink, buildAiInviteMessage, shareText } from '../../services/aiInviteLink'

const loading = ref(false)
const creating = ref(false)
const error = ref('')
const invites = ref<AiInvite[]>([])
const users = ref<AiUser[]>([])
const total = ref(0)
const totalLimit = ref(0)
const perUserLimit = ref(50)
const newCode = ref('')
const form = reactive({ label: '', maxUses: 1, expiresInDays: 30, dailyLimit: '' as string | number })

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' })
const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [inv, us] = await Promise.all([aiAdmin.listInvites(), aiAdmin.listUsers()])
    invites.value = inv.invites
    users.value = us.users
    total.value = us.total
    totalLimit.value = us.totalLimit
    perUserLimit.value = us.perUserLimit
  } catch (e) {
    error.value = message(e)
  } finally {
    loading.value = false
  }
}

async function create() {
  creating.value = true
  error.value = ''
  try {
    const dailyLimit = form.dailyLimit === '' ? null : Number(form.dailyLimit)
    const { code } = await aiAdmin.createInvite({ label: form.label, maxUses: form.maxUses || 0, expiresInDays: form.expiresInDays || 0, dailyLimit })
    newCode.value = code
    form.label = ''
    await load()
  } catch (e) {
    error.value = message(e)
  } finally {
    creating.value = false
  }
}

async function revoke(code: string) {
  if (!confirm(`作廢邀請碼 ${code}？已經開通的人不受影響。`)) return
  try {
    await aiAdmin.revokeInvite(code)
    await load()
  } catch (e) {
    error.value = message(e)
  }
}

async function editLimit(u: AiUser) {
  const input = prompt(`${u.name || u.email} 每天可以用幾次？（空白 = 預設 ${perUserLimit.value} 次）`, u.dailyLimit === null ? '' : String(u.dailyLimit))
  if (input === null) return
  const value = input.trim() === '' ? null : Number.parseInt(input, 10)
  if (value !== null && (!Number.isFinite(value) || value < 0)) return
  try {
    await aiAdmin.updateUser(u.uid, { dailyLimit: value })
    await load()
  } catch (e) {
    error.value = message(e)
  }
}

async function toggleUser(u: AiUser) {
  if (!u.revoked && !confirm(`停用 ${u.name || u.email} 的 AI 使用權？`)) return
  try {
    await aiAdmin.updateUser(u.uid, { revoked: !u.revoked })
    await load()
  } catch (e) {
    error.value = message(e)
  }
}

/** 刪除：開通紀錄和他用的邀請碼一起刪掉，之後可以重新發一組不同額度的邀請碼 */
async function removeUser(u: AiUser) {
  const others = users.value.filter(x => x.uid !== u.uid && x.code === u.code).length
  const note = others ? `\n\n注意：還有 ${others} 個人也是用邀請碼 ${u.code} 開通的，他們不受影響，但這組邀請碼之後不能再用。` : ''
  if (!confirm(`刪除 ${u.name || u.email} 的 AI 開通紀錄，並刪除邀請碼 ${u.code}？\n今天的用量會歸零，之後可以再發一組新的邀請碼給他（可設定不同額度）。${note}`)) return
  try {
    await aiAdmin.deleteUser(u.uid)
    await load()
  } catch (e) {
    error.value = message(e)
  }
}

/** 邀請碼是否已失效：作廢、人數用完、過期 */
function inviteState(i: AiInvite): string {
  if (i.revoked) return '已作廢'
  if (i.maxUses && i.uses >= i.maxUses) return '已用完'
  if (i.expiresAt && new Date(i.expiresAt).getTime() < Date.now()) return `已過期（${fmtDate(i.expiresAt)}）`
  return ''
}
const activeInvites = computed(() => invites.value.filter(i => !inviteState(i)))
const inactiveInvites = computed(() => invites.value.filter(i => inviteState(i)))
const activeUsers = computed(() => users.value.filter(u => !u.revoked))
const revokedUsers = computed(() => users.value.filter(u => u.revoked))
const showInactiveInvites = ref(false)
const showRevokedUsers = ref(false)

// QR Code：當面邀請時給對方掃
const qrFor = ref('')
const qrDataUrl = ref('')
async function toggleQr(code: string) {
  if (qrFor.value === code) { qrFor.value = ''; return }
  qrFor.value = code
  qrDataUrl.value = ''
  try {
    const QRCode = await import('qrcode')
    const svg = await QRCode.toString(buildAiInviteLink(code), { type: 'svg', margin: 1, color: { dark: '#2B2B2B', light: '#FFFFFF' } })
    if (qrFor.value === code) qrDataUrl.value = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  } catch (e) {
    console.warn('產生 QR Code 失敗', e)
    qrFor.value = ''
  }
}

const shared = ref('')
const sharedLabel = ref('')

/** 系統分享（手機的 LINE、訊息…）一段說明＋自動開通連結；不支援時複製整段文字 */
async function share(code: string) {
  const inv = invites.value.find(i => i.code === code)
  const text = buildAiInviteMessage(code, {
    link: buildAiInviteLink(code),
    dailyLimit: inv ? (inv.dailyLimit ?? perUserLimit.value) : perUserLimit.value,
    expiresAt: inv?.expiresAt ?? null,
  })
  try {
    const result = await shareText('Easy Trip AI 邀請', text, buildAiInviteLink(code))
    if (result === 'cancelled') return
    shared.value = code
    sharedLabel.value = result === 'shared' ? '已分享' : '已複製邀請文字'
    setTimeout(() => { if (shared.value === code) shared.value = '' }, 2000)
  } catch {
    error.value = '無法分享或複製，請手動複製邀請碼'
  }
}

onMounted(load)
</script>
