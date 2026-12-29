<template>
  <!-- 祕密行動的開關：預設不玩，沒打開的話 App 裡完全看不到 -->
  <div v-if="secret.kind" class="rounded-xl border border-gray-200 p-3 space-y-2" data-setting="secret" data-test="settings-secret">
    <button type="button" role="switch" :aria-checked="on" class="w-full min-h-11 flex items-center gap-3 text-left disabled:opacity-50" :disabled="busy || (!on && !store.canEditTrip) || (on && !store.canEditTrip)" data-test="settings-secret-switch" @click="toggle">
      <span class="flex-1 min-w-0"><span class="block text-sm font-bold text-jp-dark">祕密行動</span><span class="block text-xs text-gray-500 leading-relaxed">旅途中的祕密任務遊戲。白天按「到了」拆信封，晚上一起揭曉。每天的玩法要兩個人以上，長篇劇本殺一個人也能玩。</span></span>
      <span class="shrink-0 w-11 h-6 rounded-full p-0.5 transition-colors" :class="on ? 'bg-[#2F6B33]' : 'bg-[#CFC6AF]'"><span class="block w-5 h-5 rounded-full bg-white transition-transform" :class="on ? 'translate-x-5' : ''"></span></span>
    </button>
    <p v-if="!store.canEditTrip && !on" class="text-xs text-gray-500">要請能編輯行程的旅伴打開。</p>
    <template v-if="on">
      <template v-if="secret.kind === 'cloud'">
        <div class="text-xs font-bold text-gray-500">幾支手機玩</div>
        <div class="grid grid-cols-2 gap-1 bg-gray-50 p-1 rounded-lg border border-gray-200"><button v-for="p in PHONES" :key="p.id" type="button" class="min-h-11 text-sm rounded" :class="secret.main!.phones === p.id ? 'bg-white shadow font-bold text-jp-dark' : 'text-gray-500'" :aria-pressed="secret.main!.phones === p.id" :disabled="busy || !store.canEditTrip" @click="run(() => setSecretOn(true, p.id))">{{ p.n }}</button></div>
        <p class="text-xs text-gray-500 leading-relaxed">{{ secret.main!.phones === 'own' ? '每個人看自己的手機，要登入並加入這趟行程。旅伴的「今天」頁會出現邀請，不想玩可以不參加。' : `所有祕密都放在一支手機裡輪流傳，用打開的那支玩（${elsewhere ? '不是這支' : '就是這支'}）。玩家是上面的旅伴名單。` }}</p>
        <div v-if="secret.main!.phones === 'own'" class="flex items-center gap-2 text-sm"><span class="flex-1">我{{ secret.main!.in[secret.uid] === 'n' ? '沒有參加' : secret.main!.in[secret.uid] ? '有參加' : '還沒回答' }}</span><button type="button" class="min-h-11 px-4 rounded-lg bg-gray-100 font-bold" :disabled="busy" data-test="settings-secret-me" @click="run(() => joinSecret(secret.main!.in[secret.uid] !== 'y'))">{{ secret.main!.in[secret.uid] === 'y' ? '我不玩了' : '我要玩' }}</button></div>
        <p v-if="secret.main!.phones === 'own'" class="text-xs text-gray-500">拆信封時，旅伴會知道你到了那一站，幾點到不會公開。中途不玩了，已經發牌的那天還是會算完。</p>
      </template>
      <p v-else class="text-xs text-gray-500 leading-relaxed">{{ secret.kind === 'demo' ? '範例行程可以試玩，小美和阿凱由 App 代打，不會留下紀錄。' : '大家共用這支手機，輪流傳著玩。紀錄只存在這台裝置，玩家是上面的旅伴名單。' }}</p>
      <RouterLink v-if="secretOn" to="/secret" class="inline-flex min-h-11 items-center text-sm font-bold text-[#7A5A00]" data-test="settings-secret-go" @click="store.setSettingsOpen(false)">打開祕密行動<font-awesome-icon icon="fa-solid fa-chevron-right" class="ml-1 text-[10px]" /></RouterLink>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { elsewhere, joinSecret, secret, secretOn, setSecretOn } from '../../services/secret'
import { useTripStore } from '../../stores/trip'
import { useAct } from '../secret/useAct'

const PHONES = [{ id: 'own', n: '每人一支' }, { id: 'one', n: '大家共用一支' }] as const
const store = useTripStore(), { busy, run } = useAct()
const on = computed(() => !!secret.main?.on)
/** 關掉只是收起來，玩過的劇情和星星先留著 */
const toggle = () => run(() => setSecretOn(!on.value, secret.main?.phones || 'own'))
</script>
