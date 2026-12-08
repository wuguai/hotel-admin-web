<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

import {
  getDistributor,
  listQuotaLogs,
  updateDistributor,
  type DistributorItem,
  type QuotaLogItem,
} from '@/api/distributor'
import MoneyText from '@/components/MoneyText.vue'
import QuotaAdjustDialog from './QuotaAdjustDialog.vue'

const props = defineProps<{
  modelValue: boolean
  distributorId: number | null
  /** 是否具备余额调整权限（distributor:quota） */
  canQuota: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

// ------------------------------------------------------------------
// 数据状态
// ------------------------------------------------------------------
const loading = ref(false)
const detail = ref<DistributorItem | null>(null)

const form = reactive({
  contact_name: '',
  contact_mobile: '',
})

/** 余额变更暂存：弹窗确定只改这里，点「保存」才真正提交（R15） */
const pendingBalance = ref<{ target: string; remark: string } | null>(null)

const logs = ref<QuotaLogItem[]>([])
const logsTotal = ref(0)
const logsPage = ref(1)
const logsSize = ref(10)

const submitting = ref(false)
const adjustVisible = ref(false)

const canSave = computed(() => props.canQuota || pendingBalance.value === null)

const isDirty = computed(() => {
  if (!detail.value) return false
  if (pendingBalance.value) return true
  return (
    form.contact_name !== (detail.value.contact_name ?? '') ||
    form.contact_mobile !== detail.value.contact_mobile
  )
})

/** 展示的当前余额：有待保存的调整时显示目标值 + 「待保存」标记 */
const shownBalance = computed(() => {
  if (pendingBalance.value) return pendingBalance.value.target
  return detail.value?.balance ?? '0.00'
})

async function loadDetail() {
  if (props.distributorId == null) return
  loading.value = true
  try {
    const data = await getDistributor(props.distributorId)
    detail.value = data
    form.contact_name = data.contact_name ?? ''
    form.contact_mobile = data.contact_mobile
    pendingBalance.value = null
  } finally {
    loading.value = false
  }
}

async function loadLogs() {
  if (props.distributorId == null) return
  const page = await listQuotaLogs(props.distributorId, logsPage.value, logsSize.value)
  logs.value = page.list
  logsTotal.value = page.total
}

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return
    logsPage.value = 1
    await loadDetail()
    await loadLogs()
  },
)

watch([logsPage, logsSize], loadLogs)

// ------------------------------------------------------------------
// 交互
// ------------------------------------------------------------------
function onAdjustConfirm(target: string, remark: string) {
  pendingBalance.value = { target, remark }
  adjustVisible.value = false
}

async function save() {
  if (!detail.value) return
  submitting.value = true
  try {
    await updateDistributor(detail.value.id, {
      contact_name: form.contact_name.trim() || null,
      contact_mobile: form.contact_mobile.trim(),
      version: detail.value.version,
      ...(pendingBalance.value
        ? {
            balance_change: {
              target_balance: pendingBalance.value.target,
              remark: pendingBalance.value.remark,
            },
          }
        : {}),
    })
    ElMessage.success(
      pendingBalance.value
        ? `已保存，余额 ${detail.value.balance} → ${pendingBalance.value.target}`
        : '保存成功',
    )
    pendingBalance.value = null
    await loadDetail()
    logsPage.value = 1
    await loadLogs()
    emit('saved')
  } finally {
    submitting.value = false
  }
}

async function close() {
  if (isDirty.value) {
    try {
      await ElMessageBox.confirm(
        '存在未保存的修改（联系方式或余额调整），关闭将丢弃。确认关闭？',
        '放弃修改',
        { type: 'warning' },
      )
    } catch {
      return
    }
  }
  visible.value = false
}

</script>

<template>
  <el-dialog
    v-model="visible"
    :title="detail?.distributor_name ?? '分销商详情'"
    width="760px"
    :close-on-click-modal="false"
    @close="pendingBalance = null"
  >
    <div v-loading="loading">
      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="公司全称">
          {{ detail?.distributor_name }}
        </el-descriptions-item>
        <el-descriptions-item label="主体 ID">
          {{ detail?.distributor_code }}
        </el-descriptions-item>
        <el-descriptions-item label="结算方式">
          {{ detail?.settle_type_name }}
          <span class="text-sub">（创建后不可修改）</span>
        </el-descriptions-item>
        <el-descriptions-item label="是否支持授信">
          {{ detail?.credit_enabled_name }}
        </el-descriptions-item>
      </el-descriptions>

      <el-form label-width="90px" style="margin-top: 16px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="联系人">
              <el-input v-model="form.contact_name" placeholder="选填" maxlength="64" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="联系电话">
              <el-input v-model="form.contact_mobile" placeholder="必填" maxlength="20" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="充值余额">
          <div class="balance-cell">
            <MoneyText :value="shownBalance" class="balance-cell__amount" />
            <el-tag v-if="pendingBalance" type="warning" size="small">待保存</el-tag>
            <el-button
              v-if="canQuota"
              size="small"
              type="primary"
              plain
              @click="adjustVisible = true"
            >
              调整余额
            </el-button>
            <span v-if="!canQuota" class="text-sub">无余额调整权限</span>
          </div>
        </el-form-item>
      </el-form>

      <div class="detail-actions">
        <el-button @click="close">关闭</el-button>
        <el-button type="primary" :loading="submitting" @click="save">
          {{ pendingBalance ? '保存（含余额调整）' : '保存' }}
        </el-button>
      </div>

      <el-divider content-position="left">额度变更明细</el-divider>

      <el-table :data="logs" size="small" border stripe>
        <el-table-column label="操作时间" width="165">
          <template #default="{ row }">{{ row.create_time || '—' }}</template>
        </el-table-column>
        <el-table-column prop="operator_name" label="操作人" width="100" />
        <el-table-column label="原额度" width="130" align="right">
          <template #default="{ row }">
            <MoneyText :value="row.before_value" />
          </template>
        </el-table-column>
        <el-table-column label="现额度" width="130" align="right">
          <template #default="{ row }">
            <MoneyText :value="row.after_value" />
          </template>
        </el-table-column>
        <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
      </el-table>
      <div class="log-pager">
        <span class="text-sub">共 {{ logsTotal }} 条</span>
        <el-pagination
          layout="prev, pager, next"
          :current-page="logsPage"
          :page-size="logsSize"
          :total="logsTotal"
          @update:current-page="logsPage = $event"
        />
      </div>
    </div>

    <QuotaAdjustDialog
      v-model="adjustVisible"
      :current="detail?.balance ?? '0.00'"
      @confirm="onAdjustConfirm"
    />
  </el-dialog>
</template>

<style scoped>
.balance-cell {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
}

.balance-cell__amount {
  font-size: 16px;
  font-weight: 600;
  color: var(--adm-blue);
}

.detail-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin: 4px 0 12px;
}

.log-pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
}

:deep(.el-divider__text) {
  color: var(--adm-text-sub);
  font-size: 13px;
}
</style>
