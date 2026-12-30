<template>
  <div class="h-full flex flex-col bg-jp-cream">
    <AccountingDashboard class="flex-1 min-h-0" :compact="isPhone" @add="openAddExpense" @edit="openEditExpense" />

    <ExpenseModal
      :isOpen="expenseModalOpen"
      :initialData="editingExpense"
      @close="expenseModalOpen = false"
      @save="saveExpense"
      @delete="deleteExpense"
    />
    
    <ConfirmModal
      :isOpen="confirmModalOpen"
      :title="confirmTitle"
      :message="confirmMessage"
      @close="confirmModalOpen = false"
      @confirm="handleConfirmAction"
    />
  </div>
</template>

<script setup lang="ts">
import { alsoGone } from '../composables/useScope'
import { ref, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTripStore } from '../stores/trip.ts'
import ExpenseModal from '../components/ExpenseModal.vue'
import ConfirmModal from '../components/ConfirmModal.vue'
import { useConfirmModal } from '../composables/useConfirmModal'
import type { Expense } from '../stores/trip.ts'
import AccountingDashboard from '../components/tablet/AccountingDashboard.vue'
import { useLayoutMode } from '../composables/useLayoutMode'

const { isPhone } = useLayoutMode()

const store = useTripStore()

const expenseModalOpen = ref(false)
const editingExpense = ref<Expense | null>(null)
const editingIndex = ref(-1)

// 確認視窗狀態 - 使用共用 composable
const {
  isOpen: confirmModalOpen,
  title: confirmTitle,
  message: confirmMessage,
  open: openConfirmModal,
  confirm: handleConfirmAction
} = useConfirmModal()
// --- Actions ---
const openAddExpense = () => {
  // 已結算或沒有記帳權限：提示後不開視窗
  if (!store.guardExpense()) return
  editingExpense.value = null
  editingIndex.value = -1
  expenseModalOpen.value = true
}

// Android 捷徑「記一筆」：/accounting?add=1
const route = useRoute()
const router = useRouter()
const addFromLink = () => {
  if (route.query.add !== '1') return
  openAddExpense()
  void router.replace({ path: route.path })
}
onMounted(addFromLink)
// 已經在這一頁，又從別的地方按「記一筆」
watch(() => route.query.add, addFromLink)

const openEditExpense = (exp: Expense, idx: number) => {
  if (expenseModalOpen.value && !isPhone.value) {
    // 桌面版：再點同一筆就關閉；點另一筆直接換成那一筆，面板不收起
    const same = editingExpense.value === exp || (!!exp.id && editingExpense.value?.id === exp.id)
    if (same) { expenseModalOpen.value = false; return }
  }
  editingExpense.value = exp
  editingIndex.value = idx
  expenseModalOpen.value = true
}

const saveExpense = (data: Expense) => {
  if (editingIndex.value !== -1) {
    // 編輯現有 - 使用封裝的 action
    store.updateExpense(editingExpense.value?.id, editingIndex.value, data, editingExpense.value)
  } else {
    // 新增 - 使用封裝的 action
    store.addExpenseRecord(data)
  }
  expenseModalOpen.value = false
}

const deleteExpense = () => {
  openConfirmModal('刪除支出', '確定要刪除此筆支出嗎？' + alsoGone(), () => {
    // 使用封裝的 action
    store.removeExpenseById(editingExpense.value?.id, editingIndex.value)
    expenseModalOpen.value = false
  })
}

</script>
