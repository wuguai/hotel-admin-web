<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'

import { addNote, listNotes } from '@/api/order'
import type { NoteItem } from '@/api/order'

const props = defineProps<{
  modelValue: boolean
  orderId: number
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'added'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
})

const notes = ref<NoteItem[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const loading = ref(false)
const content = ref('')
const submitting = ref(false)

async function load() {
  loading.value = true
  try {
    const data = await listNotes(props.orderId, page.value, pageSize.value)
    notes.value = data.list
    total.value = data.total
  } catch {
    notes.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    content.value = ''
    page.value = 1
    load()
  },
)

async function submit() {
  const text = content.value.trim()
  if (!text) {
    ElMessage.warning('请输入备注内容')
    return
  }
  if (text.length > 30) {
    ElMessage.warning('备注不能超过 30 个字符')
    return
  }
  submitting.value = true
  try {
    await addNote(props.orderId, text)
    ElMessage.success('备注已添加')
    content.value = ''
    page.value = 1
    await load()
    emit('added')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-dialog v-model="visible" title="订单备注" width="560px" destroy-on-close>
    <div class="note-input">
      <el-input
        v-model="content"
        type="textarea"
        :rows="2"
        maxlength="30"
        show-word-limit
        placeholder="备注内容（30 字以内）"
        @keyup.ctrl.enter="submit"
      />
      <el-button type="primary" :loading="submitting" @click="submit">添加</el-button>
    </div>

    <el-table v-loading="loading" :data="notes" size="small" border class="note-table">
      <el-table-column prop="content" label="备注内容" min-width="220" />
      <el-table-column prop="operator_name" label="操作人" width="100" />
      <el-table-column label="操作时间" width="150">
        <template #default="{ row }">{{ row.create_time?.slice(0, 16) || '—' }}</template>
      </el-table-column>
    </el-table>

    <div class="note-pager">
      <el-pagination
        v-model:current-page="page"
        :page-size="pageSize"
        :total="total"
        layout="prev, pager, next"
        size="small"
        @current-change="load"
      />
    </div>
  </el-dialog>
</template>

<style scoped>
.note-input {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin-bottom: 12px;
}

.note-table {
  margin-bottom: 6px;
}

.note-pager {
  display: flex;
  justify-content: flex-end;
}
</style>
