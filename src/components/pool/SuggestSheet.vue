<template>
  <!-- 只能看的旅伴提地點：先放著，能編輯的人打開 App 就會收進攻略 -->
  <TodaySheet :isOpen="isOpen" title="還想去哪裡？" data-test="suggest-sheet" @close="emit('close')">
    <form @submit.prevent="send">
      <input v-model="name" maxlength="40" autocomplete="off" class="w-full h-[54px] px-3.5 rounded-2xl border-2 border-[#2E2C29] bg-white text-[17px]" placeholder="例如：河內藤園" aria-label="地方名稱" data-test="suggest-name" />
      <p v-if="error" class="mt-2 font-bold text-[#8B2E1D]" role="alert">{{ error }}</p>
      <button type="submit" class="mt-3 w-full min-h-[54px] rounded-[17px] bg-[#E6B422] text-[17px] font-black disabled:opacity-50" :disabled="!name.trim() || busy" data-test="suggest-go">{{ busy ? '加進去中…' : '加進去' }}</button>
      <p class="mt-2 text-[15px] text-[#625C52]">能編輯的旅伴打開 App，就會出現在攻略。</p>
    </form>
  </TodaySheet>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useVoteRound } from '../../composables/useVoteRound'
import { setPick } from '../../services/ideaPool'
import { suggestPlace } from '../../services/voteLink'
import TodaySheet from '../today/TodaySheet.vue'

const props = defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { say } = useVoteRound()
const name = ref(''), error = ref(''), busy = ref(false)
watch(() => props.isOpen, o => { if (o) name.value = error.value = '' })
async function send() {
  busy.value = true
  error.value = ''
  try {
    const r = await suggestPlace(name.value.trim())
    say(`加了「${r.name}」`)
    emit('close')
    // 自己提的當然想去
    await setPick(r.id, 'love').catch(() => {})
  } catch (e) { error.value = (e as Error).message } finally { busy.value = false }
}
</script>
