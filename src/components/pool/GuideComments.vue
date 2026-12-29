<template>
  <!-- 想去池：攻略留言 -->
  <section class="flex flex-col gap-2" data-test="guide-comments">
    <h3 class="font-bold flex items-center gap-2"><font-awesome-icon icon="fa-regular fa-comment" class="text-[#C99A12]" />旅伴留言<span v-if="list.length" class="text-xs font-normal text-[#8A8478]">{{ list.length }}</span><ScopeMark kind="seen" /></h3>
    <ul v-if="list.length" class="flex flex-col gap-2">
      <li v-for="c in list" :key="c.id" class="rounded-2xl bg-white border border-[#EEE8D8] px-4 py-2.5 flex gap-2 items-start">
        <div class="flex-1 min-w-0">
          <div class="text-xs text-[#8A8478]"><span class="font-bold text-[#55504A]">{{ c.name }}</span> · {{ when(c.createdAt) }}</div>
          <p class="text-sm whitespace-pre-line break-words">{{ c.text }}</p>
        </div>
        <button v-if="canDelete(c)" type="button" class="w-8 h-8 shrink-0 text-[#C9BF9F] hover:text-red-500" aria-label="刪除留言" @click="remove(c.id)">
          <font-awesome-icon icon="fa-solid fa-xmark" />
        </button>
      </li>
    </ul>
    <p v-else class="text-sm text-[#8A8478]">{{ store.isArchived ? '沒有人留言。' : '還沒有人留言，說說為什麼想去吧。' }}</p>
    <form v-if="!store.isArchived" class="flex gap-2" @submit.prevent="send">
      <input v-model="text" type="text" :maxlength="MAX_COMMENT" placeholder="留言給旅伴…" aria-label="留言"
        class="flex-1 min-w-0 h-11 px-3 rounded-xl border border-[#E5DFCE] bg-white text-sm" data-test="comment-input" />
      <button type="submit" class="h-11 px-4 rounded-xl bg-[#2E2C29] text-white text-sm font-bold disabled:opacity-40" :disabled="!text.trim() || sending" data-test="comment-send">送出</button>
    </form>
  </section>
</template>

<script setup lang="ts">
import ScopeMark from '../scope/ScopeMark.vue'
import { computed, ref } from 'vue'
import { addComment, deleteComment, ideaPool, myCommentName, MAX_COMMENT, type PoolComment } from '../../services/ideaPool'
import { syncState } from '../../services/cloudSync'
import { useTripStore } from '../../stores/trip'
import { useNotificationStore } from '../../stores/notification'

const props = defineProps<{ poolId: string }>()
const notify = useNotificationStore()
const store = useTripStore()
const text = ref('')
const sending = ref(false)
const list = computed(() => ideaPool.comments.filter(c => c.guideId === props.poolId))

const canDelete = (c: PoolComment) => !store.isArchived && (c.uid === ideaPool.myId || (ideaPool.cloud && syncState.ownerId === ideaPool.myId))

const when = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const send = async () => {
  if (!text.value.trim() || sending.value) return
  sending.value = true
  try {
    await addComment(props.poolId, text.value, myCommentName())
    text.value = ''
  } catch (e) {
    console.error(e)
    notify.add('留言沒有送出，請稍後再試', 'error')
  } finally {
    sending.value = false
  }
}

const remove = async (id: string) => {
  try {
    await deleteComment(id)
  } catch (e) {
    console.error(e)
    notify.add('刪除失敗，請稍後再試', 'error')
  }
}
</script>
