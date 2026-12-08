<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'

import { changeOrderStatus } from '@/api/order'
import type { StatusOption } from '@/api/order'

const props = defineProps<{
  modelValue: boolean
  orderId: number
  currentStatus: number
  currentStatusKey: string
  options: StatusOption[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'updated', payload: { after_status: number; after_status_name: string; changed: boolean }): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
})

const targetKey = ref('')
const remark = ref('')
const submitting = ref(false)

/**
 * 目标状态 id 取自后端 `status_ids`，前端不再抄一份映射。
 * 「订单取消」对应 [4, 7]，取第一个 4——7 是系统超时自动产生的，人工只写 4。
 */
function localStatusOf(key: string): number | undefined {
  const option = props.options.find((s) => s.value === key)
  return option?.status_ids?.[0]
}

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    targetKey.value = props.currentStatusKey
    remark.value = ''
  },
)

async function submit() {
  if (!targetKey.value) {
    ElMessage.warning('请选择目标状态')
    return
  }
  const toStatus = localStatusOf(targetKey.value)
  if (toStatus === undefined) {
    ElMessage.warning('该状态不支持人工设置')
    return
  }
  submitting.value = true
  try {
    const data = await changeOrderStatus(props.orderId, {
      to_status: toStatus,
      remark: remark.value.trim() || undefined,
      // 带上"打开弹窗时看到的状态"，别人改过就会被服务端挡住
      expected_status: props.currentStatus,
    })
    ElMessage.success(data.changed ? `已改为「${data.after_status_name}」` : '状态未变化')
    emit('updated', data)
    visible.value = false
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-dialog v-model="visible" title="编辑订单状态" width="420px" destroy-on-close>
    <el-alert
      type="info"
      :closable="false"
      show-icon
      title="不做流转限制"
      description="产品确认：运营自行判断，改错可直接再改回来，每次变更都会留痕。"
      class="status-tip"
    />

    <el-radio-group v-model="targetKey" class="status-group">
      <el-radio v-for="s in options" :key="s.value" :value="s.value" border>
        {{ s.label }}
      </el-radio>
    </el-radio-group>

    <el-input
      v-model="remark"
      type="textarea"
      :rows="2"
      maxlength="255"
      show-word-limit
      placeholder="变更原因（建议填写，便于后续追溯）"
      class="status-remark"
    />

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submit">确定</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.status-tip {
  margin-bottom: 14px;
}

.status-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.status-group :deep(.el-radio) {
  margin-right: 0;
}

.status-remark {
  margin-top: 4px;
}
</style>
