<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'

import { formatMoney } from '@/utils/format'

const props = defineProps<{
  modelValue: boolean
  /** 当前余额（字符串） */
  current: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  /** 确认后把值交给父组件暂存，本弹窗不直接提交 */
  (e: 'confirm', target: string, remark: string): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const formRef = ref()

const form = reactive({
  target: '',
  remark: '',
})

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    form.target = props.current
    form.remark = ''
  },
)

function submit() {
  const target = String(form.target ?? '').trim()
  if (!/^\d+(\.\d{1,2})?$/.test(target)) {
    ElMessage.error('请输入合法金额（≥0，最多 2 位小数）')
    return
  }
  const remark = form.remark.trim()
  if (!remark) {
    ElMessage.error('请填写变更备注（必填）')
    return
  }
  emit('confirm', target, remark)
}
</script>

<template>
  <el-dialog v-model="visible" title="调整充值余额" width="440px" append-to-body>
    <el-alert
      type="warning"
      :closable="false"
      show-icon
      title="覆盖式调账：输入的是调整后的余额，不是增加额。"
      style="margin-bottom: 14px"
    />
    <el-form label-width="80px">
      <el-form-item label="当前余额">
        <span class="current-balance">{{ formatMoney(current) }}</span>
      </el-form-item>
      <el-form-item label="调整后余额" required>
        <el-input v-model="form.target" placeholder="输入目标值" />
      </el-form-item>
      <el-form-item label="变更备注" required>
        <el-input
          v-model="form.remark"
          type="textarea"
          :rows="3"
          maxlength="255"
          show-word-limit
          placeholder="必填，写入明细供对账追溯"
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" @click="submit">暂存调整</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.current-balance {
  font-size: 16px;
  font-weight: 600;
  color: var(--adm-blue);
}
</style>
