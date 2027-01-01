<template>
  <!-- 請大家投票：看過要傳什麼再傳出去。連結不用登入，兩週後過期，也可以作廢 -->
  <TodaySheet :isOpen="isOpen" :title="nudge ? '提醒還沒投的人' : '請大家投票'" data-test="vote-ask" @close="emit('close')">
    <p class="-mt-2 mb-3 text-[15px] text-[#625C52]">{{ linkable ? '傳到 LINE 群組，點開就能投，不用下載，也不用登入。' : blocked.text }}</p>
    <div class="rounded-[18px] border-[1.5px] border-[#EAE3D0] bg-white overflow-hidden">
      <div v-if="pics.length" class="grid grid-cols-3 h-[92px]"><PlaceThumb v-for="c in pics" :key="c.id" :place="c" class="text-3xl" :class="pics.length === 1 ? 'col-span-3' : pics.length === 2 && c === pics[0] ? 'col-span-2' : ''" /></div>
      <p class="px-4 py-3 text-[15px] whitespace-pre-line break-words" data-test="ask-text">{{ text }}</p>
    </div>
    <template v-if="linkable">
      <p v-if="error" class="mt-3 rounded-2xl bg-[#FBE3DC] px-4 py-2.5 text-[15px] font-bold text-[#7E2A18]" role="alert" data-test="ask-error">{{ error }}<button type="button" class="min-h-11 ml-2 underline" @click="load">再試一次</button></p>
      <button type="button" class="mt-3 w-full min-h-[54px] rounded-[17px] bg-[#E6B422] text-[17px] font-black disabled:opacity-50" :disabled="!link" data-test="ask-send" @click="send"><font-awesome-icon :icon="link || error ? 'fa-solid fa-paper-plane' : 'fa-solid fa-spinner'" :spin="!link && !error" class="mr-2" />{{ link || error ? '傳出去' : '正在準備連結…' }}</button>
      <div v-if="link" class="mt-1 flex items-center gap-3 text-[14px] text-[#625C52]"><span class="flex-1">{{ until }} 前有效。拿到連結的人看得到這些地方和旅伴名字。</span><button type="button" class="min-h-11 px-1 shrink-0 font-bold underline" data-test="ask-revoke" @click="revoke">作廢</button></div>
    </template>
    <button v-else type="button" class="mt-3 w-full min-h-[54px] rounded-[17px] bg-[#E6B422] text-[17px] font-black" data-test="ask-blocked" @click="blocked.act">{{ blocked.button }}</button>
  </TodaySheet>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { openCopy } from '../../services/copyTrip'
import { useVoteRound } from '../../composables/useVoteRound'
import { shareText } from '../../services/aiInviteLink'
import { ideaPool } from '../../services/ideaPool'
import { dropVoteLink, getVoteLink, startRound, voteUrl, type VoteLink } from '../../services/voteLink'
import { useNotificationStore } from '../../stores/notification'
import { useTripListStore } from '../../stores/tripList'
import TodaySheet from '../today/TodaySheet.vue'
import PlaceThumb from './PlaceThumb.vue'
import { cardOf } from './voteCard'

const props = defineProps<{ isOpen: boolean; nudge: boolean }>()
const emit = defineEmits<{ close: []; sent: []; try: [] }>()
const { store, open, waiting, say } = useVoteRound()
const list = useTripListStore(), notify = useNotificationStore()

const linkable = computed(() => ideaPool.cloud)
const pics = computed(() => { const c = open.value.map(cardOf); return [...c.filter(x => x.image), ...c.filter(x => !x.image)].slice(0, 3) })
const title = computed(() => store.title || '這趟旅行')
const text = computed(() => {
  const left = waiting.value.filter(v => v.id !== ideaPool.myId).map(v => v.name)
  return props.nudge && left.length && left.length < 4 ? `「${title.value}」就差${left.join('、')}了，投一下想去哪，大概 1 分鐘` : `「${title.value}」想去哪？來投票！${open.value.length} 個地方，大概 1 分鐘`
})

const link = ref<VoteLink | null>(null), error = ref('')
let turn = 0
// 先把連結準備好：按下去才去要的話，手機會因為等太久不讓分享
async function load() {
  const mine = ++turn
  link.value = null
  error.value = ''
  if (!linkable.value) return
  try { const r = await getVoteLink(); if (mine === turn) link.value = r } catch (e) { if (mine === turn) error.value = (e as Error).message }
}
watch(() => props.isOpen, o => { if (o) void load() }, { immediate: true })
const until = computed(() => { const d = new Date(link.value!.expiresAt); return `${d.getMonth() + 1}/${d.getDate()}` })

async function send() {
  const url = voteUrl(link.value!.code)
  let how: Awaited<ReturnType<typeof shareText>>
  try { how = await shareText('大家一起投票', `${text.value}\n${url}`, url) } catch { return notify.add('這個瀏覽器不能分享也不能複製，換一個試試', 'error') }
  if (how === 'cancelled') return
  say(how === 'copied' ? '複製好了，貼到群組就行' : '傳出去了')
  emit('sent')
  startRound().catch(e => notify.add(`連結可以用，但沒通知到旅伴：${(e as Error).message}`, 'warning'))
}
async function revoke() {
  if (!window.confirm('作廢後，傳出去的連結就打不開了。大家投過的票還在。要作廢嗎？')) return
  try { await dropVoteLink(); say('連結作廢了'); emit('close') } catch (e) { error.value = (e as Error).message }
}

/** 還不能傳連結的時候：範例、還沒登入、還沒上傳 */
const blocked = computed(() => {
  if (list.activeTrip?.example) return { text: '這是範例，傳不出去。複製成自己的行程，就會有投票連結。', button: '複製成自己的', act: () => { emit('close'); openCopy(list.activeTripId) } }
  return { text: '要先登入，把這趟放上雲端，大家的票才收得到。', button: '去登入', act: () => { emit('close'); store.setSettingsOpen(true, 'account') } }
})
</script>
