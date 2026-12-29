<template>
  <!-- 祕密行動：設定打開才有。今天、筆記、劇情、星星 -->
  <div ref="page" class="sg h-full overflow-y-auto bg-[#FDFCF6]" data-test="secret-view">
    <div class="max-w-[560px] mx-auto px-4 pt-1 md:pt-4 pb-[calc(120px+env(safe-area-inset-bottom))] flex flex-col gap-4">
      <h1 v-if="!full" class="hidden md:block text-2xl font-black">祕密行動</h1>

      <section v-if="!secretOn" class="box flex flex-col gap-3" data-test="secret-off">
        <p v-if="elsewhere">這趟是大家共用一支手機玩，要用打開祕密行動的那支手機。</p>
        <p v-else-if="secret.kind === 'cloud' && !secret.ready">現在讀不到祕密行動。管理者還沒更新資料庫規則，或是沒有網路。</p>
        <p v-else>這趟沒有玩祕密行動。想玩的話，到「設定 → 行程資訊」打開。</p>
        <button type="button" class="btn" @click="store.setSettingsOpen(true, 'trip')">打開設定</button>
      </section>

      <SecretJoin v-else-if="askedToJoin" />

      <template v-else>
        <div v-if="!full" class="grid gap-1 p-1 rounded-2xl bg-[#F3ECDA]" :style="{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }" role="tablist">
          <button v-for="t in tabs" :key="t.id" type="button" role="tab" :aria-selected="tab === t.id" class="min-h-11 rounded-xl whitespace-nowrap" :class="tab === t.id ? 'bg-white shadow font-bold' : ''" :data-test="`secret-tab-${t.id}`" @click="tab = t.id">{{ t.n }}<em v-if="t.id === 'board' && fresh && tab !== 'board'" class="nw !px-1 ml-0.5">新</em></button>
        </div>

        <LongGame v-if="long === 'play' && shown" :key="shown.doc" :doc="shown.doc" :g="shown.g" :now="now" @close="long = ''" @top="top" />
        <LongStart v-else-if="long === 'shelf'" :now="now" @close="long = ''" @started="openLong('')" @top="top" />
        <SoloGame v-else-if="solo" :now="now" @close="solo = false" @top="top" />
        <SecretGames v-else-if="games" :players="gamers" :day="day?.phase === 'play' ? day : undefined" @close="games = false" />
        <SecretNotes v-else-if="tab === 'notes' && day" :key="day.date" :day="day" />
        <CaseBoard v-else-if="tab === 'board' && day" :key="`b${day.date}`" :day="day" />
        <SecretPlot v-else-if="tab === 'plot'" @long="openLong" @solo="solo = true" />
        <SecretRank v-else-if="tab === 'rank'" :over="phase.phase === 'after' || lastDone" />

        <template v-else>
          <p v-if="secret.kind === 'demo'" class="rounded-2xl bg-[#E3ECD6] px-4 py-2.5 text-[15px]" data-test="secret-demo">這是試玩：{{ day?.players.includes(EXTRA.uid) ? '小美、阿凱和小雨' : '小美和阿凱' }}由 App 代打，離開後不會留下紀錄。<button v-if="day?.phase === 'done' && at && at.index < store.days.length - 1" type="button" class="underline font-bold min-h-8" @click="secret.demoDate = dayIsoDate(store.startDate, at.index + 1)">玩下一天</button></p>
          <SoloCard v-if="soloFirst" :now="now" @open="solo = true" />
          <LongCard v-if="longOn && (longNow || !day)" :now="now" @open="openLong('')" @shelf="long = 'shelf'" />
          <section v-if="!at" class="box flex flex-col gap-3" data-test="secret-wait">
            <p>{{ phase.phase === 'before' ? `再 ${phase.daysUntil} 天出發。出發那天早上打開這裡，就能開始第一天。` : phase.phase === 'after' ? '這趟玩完了。劇情和星星都還在，隨時能回來看。' : '先到設定填出發日期，旅途中就能開始。' }}</p>
            <p v-if="phase.phase !== 'after'">參加的人：{{ secretPeople.map(p => p.name).join('、') }}</p>
            <button type="button" class="btn line" @click="games = true">先玩小遊戲</button>
          </section>
          <section v-else-if="!day && secretPeople.length < 2" class="box flex flex-col gap-3" data-test="secret-alone">
            <p>每天的祕密行動要兩個人以上才能玩。{{ waitingJoin.length ? `${waitingJoin.join('、')}還沒回答要不要參加。` : onePhone ? '到「設定 → 行程資訊」加旅伴。' : '先邀請旅伴加入這趟行程，或在設定改成「大家共用一支」。' }}</p>
            <button type="button" class="btn line" @click="store.setSettingsOpen(true, 'trip')">打開設定</button>
          </section>
          <p v-else-if="!day && store.isArchived" class="box">這趟已經封存，不能再開新的一天。</p>
          <SecretStart v-else-if="!day" :date="at.date" />
          <component :is="day.from ? SecretSoFar : SecretFilm" v-else-if="day.phase === 'play' && !isSeen(day.date, 'film')" :day="day" @done="markSeen(day.date, 'film')" />
          <section v-else-if="!isPlayer(day) && day.phase !== 'done'" class="box"><p>今天的玩家是{{ day.players.map(u => day!.names[u]).join('、') }}。你明天可以一起玩，晚上結算後也看得到結果。</p></section>
          <template v-else-if="day.phase === 'reveal'"><component :is="REVEAL[day.mode] || StoryReveal" :day="day" /></template>
          <template v-else-if="day.phase === 'play' && day.shown.includes('v')"><component :is="NIGHT[day.mode] || StoryVote" :day="day" /></template>
          <DayPanel v-else-if="day.phase === 'play'" :day="day" :now="now" :fresh="fresh" @games="games = true" @board="tab = 'board'" />
          <EndFilm v-else-if="!goesOn(day) && !isSeen(day.date, 'end')" :day="day" @done="markSeen(day.date, 'end')" />
          <template v-else><p v-if="goesOn(day)" class="rounded-2xl bg-[#FBF0CB] px-4 py-3" data-test="secret-tomorrow"><b>{{ dayTitle(day) }}還沒完。</b>明天打開這裡，按「接著玩」，沒人演的本子會在路上輪流撿到。</p><AwardCard :day="day" /><DayStars :day="day" /><button type="button" class="btn" @click="tab = 'plot'">看今天的劇情</button><button type="button" class="btn line" @click="games = true">再玩個小遊戲</button></template>
          <LongCard v-if="longOn && !longNow && day" :now="now" @shelf="long = 'shelf'" />
          <SoloCard v-if="longOn && !soloFirst && (soloGame || at && !store.isArchived)" :now="now" @open="solo = true" />
        </template>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, ref, watch, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AwardCard from '../components/secret/award/AwardCard.vue'
import BombNight from '../components/secret/BombNight.vue'
import BombReveal from '../components/secret/BombReveal.vue'
import CaseBoard from '../components/secret/CaseBoard.vue'
import DayPanel from '../components/secret/DayPanel.vue'
import DayStars from '../components/secret/DayStars.vue'
import EndFilm from '../components/secret/EndFilm.vue'
import NightVote from '../components/secret/NightVote.vue'
import PinNight from '../components/secret/PinNight.vue'
import PinReveal from '../components/secret/PinReveal.vue'
import RevealStage from '../components/secret/RevealStage.vue'
import LongCard from '../components/secret/long/LongCard.vue'
import SoloCard from '../components/secret/solo/SoloCard.vue'
import SecretFilm from '../components/secret/SecretFilm.vue'
import SecretGames from '../components/secret/SecretGames.vue'
import SecretJoin from '../components/secret/SecretJoin.vue'
import SecretNotes from '../components/secret/SecretNotes.vue'
import SecretPlot from '../components/secret/SecretPlot.vue'
import SecretRank from '../components/secret/SecretRank.vue'
import SecretSoFar from '../components/secret/SecretSoFar.vue'
import SecretStart from '../components/secret/SecretStart.vue'
import StoryReveal from '../components/secret/StoryReveal.vue'
import StoryVote from '../components/secret/StoryVote.vue'
import { playersOf } from '../components/secret/players'
import '../components/secret/secret.css'
import { EXTRA, askedToJoin, elsewhere, isPlayer, isSeen, markSeen, onePhone, secret, secretOn, secretPeople, secretToday, waitingJoin } from '../services/secret'
import { inLong, longList, longNow } from '../services/longGame'
import { soloAlone, soloGame } from '../services/solo'
import { useTripStore } from '../stores/trip'
import { MAX_PLAYERS, dayTitle, hasBoard } from '../utils/secret'
import { goesOn } from '../utils/secretScript'
import { dayIsoDate, tripPhase } from '../utils/today'

/** 晚上和揭曉的畫面；偵探任務和劇本殺用 StoryVote、StoryReveal */
const NIGHT: Record<string, Component> = { spy: NightVote, all: NightVote, pin: PinNight, bomb: BombNight }, REVEAL: Record<string, Component> = { spy: RevealStage, all: RevealStage, pin: PinReveal, bomb: BombReveal }
/** 長篇的畫面、圖和字型很大，打開才下載 */
const LongGame = defineAsyncComponent(() => import('../components/secret/long/LongGame.vue')), LongStart = defineAsyncComponent(() => import('../components/secret/long/LongStart.vue')), SoloGame = defineAsyncComponent(() => import('../components/secret/solo/SoloGame.vue'))
const store = useTripStore(), route = useRoute(), router = useRouter()
const now = ref(new Date()), timer = window.setInterval(() => { now.value = new Date() }, 20_000)
onBeforeUnmount(() => clearInterval(timer))
const phase = computed(() => tripPhase(store.startDate, store.days.length, now.value))
const at = computed(() => secretToday(now.value)), day = computed(() => at.value ? secret.days[at.value.date] : undefined)
const tab = ref<'today' | 'board' | 'notes' | 'plot' | 'rank'>('today'), games = ref(false), solo = ref(false), long = ref<'' | 'play' | 'shelf'>('')
/** 打開哪一本：平常是現在這本，「劇情」可以翻以前的 */
const longDoc = ref(''), shown = computed(() => longList.value.find(l => l.doc === longDoc.value) || longNow.value)
const openLong = (doc: string) => { longDoc.value = doc; long.value = 'play' }
/** 整頁都是遊戲：上面的標題和頁籤收起來 */
const full = computed(() => games.value || solo.value || (long.value === 'play' ? !!shown.value : long.value === 'shelf'))
/** 正在看信、短片、投票、揭曉時不插進來。沒開新的一天、白天和結算後才有 */
const longOn = computed(() => !day.value || !isPlayer(day.value) || (day.value.phase === 'play' ? isSeen(day.value.date, 'film') && !day.value.shown.includes('v') : day.value.phase === 'done' && (goesOn(day.value) || isSeen(day.value.date, 'end'))))
/** 昨天的旅人：只有一個人，或已經在玩又還沒走完，就放在最上面 */
const soloFirst = computed(() => longOn.value && !day.value && (soloGame.value ? soloAlone.value || !soloGame.value.end : soloAlone.value && !!at.value && !store.isArchived))
const tabs = computed(() => [{ id: 'today' as const, n: '今天' }, ...(day.value && isPlayer(day.value) && hasBoard(day.value) ? [{ id: 'board' as const, n: day.value.mode === 'script' ? '案件板' : '案件簿' }] : []), ...(day.value && isPlayer(day.value) ? [{ id: 'notes' as const, n: '筆記' }] : []), { id: 'plot' as const, n: '劇情' }, { id: 'rank' as const, n: '星星' }])
/** 案件板上有沒看過的：信、貼出來的句子、公開的線索 */
const boardKey = computed(() => { const d = day.value; return d && d.phase === 'play' && hasBoard(d) && isPlayer(d) ? `b${d.shown.filter(x => x !== 'v' && x !== 'g').length}.${d.post?.length || 0}.${Object.keys(d.pub || {}).length}` : '' })
const fresh = computed(() => !!boardKey.value && boardKey.value !== 'b0.0.0' && !isSeen(day.value!.date, boardKey.value))
watch([tab, boardKey], () => { if (tab.value === 'board' && fresh.value) markSeen(day.value!.date, boardKey.value) })
watch(tabs, l => { if (!l.some(t => t.id === tab.value)) tab.value = 'today' })
/** 今天已經開局就是今天的玩家，不然就是參加的人 */
const gamers = computed(() => day.value ? playersOf(day.value) : secretPeople.value.slice(0, MAX_PLAYERS).map((p, look) => ({ ...p, look })))
const lastDone = computed(() => { const d = store.days.length ? secret.days[dayIsoDate(store.startDate, store.days.length - 1)] : undefined; return d?.phase === 'done' })
watch(() => route.query, q => {
  if (q.solo) { solo.value = true; void router.replace({ path: '/secret' }) } else if (q.long) { long.value = longNow.value && inLong(longNow.value.g) ? 'play' : 'shelf'; void router.replace({ path: '/secret', query: q.book ? { book: q.book } : {} }) } else if (q.play) { games.value = true; void router.replace({ path: '/secret' }) } else if (q.tab === 'plot' || q.tab === 'rank') { tab.value = q.tab; void router.replace({ path: '/secret' }) }
}, { immediate: true })
const page = ref<HTMLElement | null>(null)
/** 換了一段就回到最上面 */
async function top() { await nextTick(); if (page.value) page.value.scrollTop = 0 }
watch(() => [tab.value, games.value, solo.value, long.value, day.value?.phase, day.value?.shown.includes('v'), day.value && isSeen(day.value.date, 'film')], top)
</script>
