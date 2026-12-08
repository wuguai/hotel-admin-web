<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

import {
  deleteExtra,
  getFilterOptions,
  getOrderDetail,
  listExtras,
  listStatusLogs,
  refreshOrder,
} from '@/api/order'
import type { OrderDetail, OrderExtraItem, StatusLogItem, StatusOption } from '@/api/order'
import MoneyText from '@/components/MoneyText.vue'
import { orderStatusTag } from '@/utils/dict'
import ExtraDialog from './ExtraDialog.vue'
import NoteDialog from './NoteDialog.vue'
import StatusEditDialog from './StatusEditDialog.vue'

const props = defineProps<{
  modelValue: boolean
  orderId: number | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'closed'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (v: boolean) => {
    emit('update:modelValue', v)
    if (!v) emit('closed')
  },
})

const loading = ref(false)
const detail = ref<OrderDetail | null>(null)
const statusOptions = ref<StatusOption[]>([])
const extras = ref<OrderExtraItem[]>([])
const finance = ref<OrderDetail['finance'] | null>(null)

const logs = ref<StatusLogItem[]>([])
const logTotal = ref(0)
const logPage = ref(1)
const logSize = ref(10)

const activeSections = ref(['booking', 'distributor', 'supplier', 'extra', 'logs'])
const tab = ref('supplier')

const statusDialog = ref(false)
const noteDialog = ref(false)
const extraDialog = ref(false)
const editingExtra = ref<OrderExtraItem | null>(null)
const refreshing = ref(false)

async function loadDetail() {
  if (!props.orderId) return
  loading.value = true
  try {
    detail.value = await getOrderDetail(props.orderId)
    finance.value = detail.value.finance
    await loadExtras()
  } catch {
    detail.value = null
  } finally {
    loading.value = false
  }
}

async function loadExtras() {
  if (!props.orderId) return
  try {
    const data = await listExtras(props.orderId)
    extras.value = data.list
    finance.value = data.finance
  } catch {
    extras.value = []
  }
}

async function loadLogs() {
  if (!props.orderId) return
  try {
    const data = await listStatusLogs(props.orderId, logPage.value, logSize.value)
    logs.value = data.list
    logTotal.value = data.total
  } catch {
    logs.value = []
    logTotal.value = 0
  }
}

async function loadOptions() {
  if (statusOptions.value.length) return
  try {
    statusOptions.value = (await getFilterOptions()).status
  } catch {
    statusOptions.value = []
  }
}

watch(
  () => props.modelValue,
  async (open) => {
    if (!open || !props.orderId) return
    tab.value = 'supplier'
    logPage.value = 1
    await loadOptions()
    await loadDetail()
    await loadLogs()
  },
)

async function onRefresh() {
  if (!props.orderId) return
  refreshing.value = true
  try {
    const data = await refreshOrder(props.orderId)
    ElMessage.success(
      data.changed ? `供应商状态已同步为「${data.after_status_name}」` : '供应商状态无变化',
    )
    await loadDetail()
    await loadLogs()
  } finally {
    refreshing.value = false
  }
}

function onStatusUpdated() {
  loadDetail()
  loadLogs()
}

function onNoteAdded() {
  loadDetail()
  loadLogs()
}

function openExtraDialog(extra: OrderExtraItem | null) {
  editingExtra.value = extra
  extraDialog.value = true
}

async function onExtraSaved() {
  await loadExtras()
  await loadLogs()
}

async function onDeleteExtra(extra: OrderExtraItem) {
  if (!props.orderId) return
  try {
    await ElMessageBox.confirm(
      `删除「${extra.name}」后订单金额会立即重算，是否继续？`,
      '删除附加品',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  await deleteExtra(props.orderId, extra.id)
  ElMessage.success('附加品已删除')
  await onExtraSaved()
}

function money(value: string | null | undefined) {
  return value ?? '0.00'
}
</script>

<template>
  <el-drawer
    v-model="visible"
    :title="detail ? `订单详情 · ${detail.order_no}` : '订单详情'"
    size="72%"
    direction="rtl"
    destroy-on-close
    class="order-drawer"
  >
    <template #header>
      <div class="drawer-head">
        <div class="drawer-head__title">
          <span class="drawer-head__no">{{ detail?.order_no || '订单详情' }}</span>
          <el-tag
            v-if="detail"
            size="small"
            :type="orderStatusTag(detail.booking.status_key)"
          >
            {{ detail.booking.status_name }}
          </el-tag>
        </div>
        <div class="drawer-head__actions">
          <el-button size="small" :loading="refreshing" @click="onRefresh">刷新供应商状态</el-button>
          <el-button size="small" @click="noteDialog = true">备注</el-button>
          <el-button size="small" type="primary" @click="statusDialog = true">编辑状态</el-button>
        </div>
      </div>
    </template>

    <div v-loading="loading" class="detail">
      <template v-if="detail">
        <!-- 财务概览 -->
        <div class="finance-row">
          <div class="finance-row__item">
            <span class="finance-row__label">销售金额</span>
            <span class="finance-row__value"><MoneyText :value="money(finance?.sale_price_total)" /></span>
          </div>
          <div class="finance-row__item">
            <span class="finance-row__label">成本</span>
            <span class="finance-row__value"><MoneyText :value="money(finance?.cost_price_total)" /></span>
          </div>
          <div class="finance-row__item finance-row__item--profit">
            <span class="finance-row__label">利润</span>
            <span class="finance-row__value">
              <MoneyText :value="money(finance?.profit)" />
              <em class="finance-row__rate">{{ finance?.profit_rate_text }}</em>
            </span>
          </div>
          <div class="finance-row__item">
            <span class="finance-row__label">基础金额（供应商成本 + 加价）</span>
            <span class="finance-row__value finance-row__value--small">
              <MoneyText :value="money(finance?.sale_price)" />
              <em class="finance-row__sub">
                （成本 <MoneyText :value="money(finance?.cost_price)" /> + 加价
                <MoneyText :value="money(finance?.markup_amount)" />）
              </em>
            </span>
          </div>
        </div>

        <el-collapse v-model="activeSections" class="detail__collapse">
          <!-- 一、预定信息 -->
          <el-collapse-item name="booking" title="一、预定信息">
            <div class="block-title">订单标识</div>
            <el-descriptions :column="3" border size="small" class="desc">
              <el-descriptions-item label="订单号">{{ detail.booking.order_no }}</el-descriptions-item>
              <el-descriptions-item label="发票类型">{{ detail.booking.invoice_type_name }}</el-descriptions-item>
              <el-descriptions-item label="下单来源">{{ detail.order_source === 4 ? '种子数据' : detail.order_source === 2 ? 'PC 自助' : 'OpenAPI' }}</el-descriptions-item>
            </el-descriptions>

            <div class="block-title">酒店信息</div>
            <el-descriptions :column="3" border size="small" class="desc">
              <el-descriptions-item label="供应商酒店">
                {{ detail.booking.hotel.supplier_hotel_name || '—' }}
                <span class="desc-sub">{{ detail.booking.hotel.supplier_hotel_id }}</span>
              </el-descriptions-item>
              <el-descriptions-item label="公共库酒店">
                {{ detail.booking.hotel.hotel_name }}
                <span class="desc-sub">#{{ detail.booking.hotel.hotel_id }}</span>
              </el-descriptions-item>
              <el-descriptions-item label="国家城市">
                {{ detail.booking.hotel.country_name || '—' }} / {{ detail.booking.hotel.city_name || '—' }}
              </el-descriptions-item>
              <el-descriptions-item label="地址" :span="2">{{ detail.booking.hotel.address || '—' }}</el-descriptions-item>
              <el-descriptions-item label="电话">{{ detail.booking.hotel.phone || '—' }}</el-descriptions-item>
            </el-descriptions>

            <div class="block-title">订单信息</div>
            <el-descriptions :column="3" border size="small" class="desc">
              <el-descriptions-item label="联系人">
                {{ detail.booking.contact_name }} · {{ detail.booking.contact_mobile }}
              </el-descriptions-item>
              <el-descriptions-item label="预订时间">{{ detail.booking.create_time || '—' }}</el-descriptions-item>
              <el-descriptions-item label="入离日期">
                {{ detail.booking.check_in }} ~ {{ detail.booking.check_out }}（{{ detail.booking.night_count }} 晚 /
                {{ detail.booking.room_count }} 间）
              </el-descriptions-item>
              <el-descriptions-item label="订单状态">
                <el-tag size="small" :type="orderStatusTag(detail.booking.status_key)">
                  {{ detail.booking.status_name }}
                </el-tag>
              </el-descriptions-item>
              <el-descriptions-item label="确认号">{{ detail.booking.confirm_no || '—' }}</el-descriptions-item>
              <el-descriptions-item label="入住人">
                {{ detail.guests.map((g) => g.name).join('、') || '—' }}
              </el-descriptions-item>
            </el-descriptions>

            <div class="block-title">房型信息</div>
            <el-tabs v-model="tab" class="room-tabs">
              <el-tab-pane label="供应商" name="supplier">
                <el-descriptions :column="2" border size="small">
                  <el-descriptions-item label="酒店 id">{{ detail.room_info.supplier.hotel_id }}</el-descriptions-item>
                  <el-descriptions-item label="房型 id">{{ detail.room_info.supplier.room_type_id }}</el-descriptions-item>
                  <el-descriptions-item label="房型名称">{{ detail.room_info.supplier.room_type_name || '—' }}</el-descriptions-item>
                  <el-descriptions-item label="价格计划 id">{{ detail.room_info.supplier.rate_plan_id }}</el-descriptions-item>
                </el-descriptions>
              </el-tab-pane>
              <el-tab-pane label="公共库" name="library">
                <el-alert
                  type="info"
                  :closable="false"
                  show-icon
                  :title="detail.room_info.library_unsupported_reason"
                />
                <el-descriptions :column="2" border size="small" class="desc">
                  <el-descriptions-item label="酒店 id">{{ detail.booking.hotel.hotel_id }}</el-descriptions-item>
                  <el-descriptions-item label="房型 id">—</el-descriptions-item>
                  <el-descriptions-item label="房型名称（中/英）">—</el-descriptions-item>
                  <el-descriptions-item label="价格计划 id">—</el-descriptions-item>
                </el-descriptions>
              </el-tab-pane>
            </el-tabs>

            <div class="block-title">关键信息</div>
            <el-table :data="detail.key_info" size="small" border class="key-table">
              <el-table-column prop="date" label="入住日期" width="120" />
              <el-table-column prop="room_count" label="间数" width="80" align="center" />
              <el-table-column label="售价" width="110" align="right">
                <template #default="{ row }"><MoneyText :value="row.sale_price" /></template>
              </el-table-column>
              <el-table-column label="成本" width="110" align="right">
                <template #default="{ row }"><MoneyText :value="row.cost_price" /></template>
              </el-table-column>
              <el-table-column label="早餐" width="80" align="center">
                <template #default="{ row }">{{ row.breakfast }} 份</template>
              </el-table-column>
            </el-table>
          </el-collapse-item>

          <!-- 二、分销商 -->
          <el-collapse-item name="distributor" title="二、分销商信息">
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="公司名称">
                {{ detail.distributor.distributor_name || '—' }}
                <span v-if="detail.distributor.distributor_id" class="desc-sub">
                  #{{ detail.distributor.distributor_id }}
                </span>
              </el-descriptions-item>
              <el-descriptions-item label="分销商订单号">{{ detail.distributor.distributor_order_id || '—' }}</el-descriptions-item>
              <el-descriptions-item label="联系人">{{ detail.distributor.contact_name || '—' }}</el-descriptions-item>
              <el-descriptions-item label="联系电话">{{ detail.distributor.contact_mobile || '—' }}</el-descriptions-item>
            </el-descriptions>
          </el-collapse-item>

          <!-- 三、供应商 -->
          <el-collapse-item name="supplier" title="三、供应商信息">
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="公司名称">
                {{ detail.supplier.supplier_name || '—' }}
                <span class="desc-sub">#{{ detail.supplier.supplier_id }}</span>
              </el-descriptions-item>
              <el-descriptions-item label="供应商订单号">{{ detail.supplier.supplier_order_id || '—' }}</el-descriptions-item>
              <el-descriptions-item label="联系人">{{ detail.supplier.contact_name || '未维护' }}</el-descriptions-item>
              <el-descriptions-item label="联系电话">{{ detail.supplier.contact_mobile || '—' }}</el-descriptions-item>
              <el-descriptions-item label="确认号">{{ detail.supplier.confirm_no || '—' }}</el-descriptions-item>
              <el-descriptions-item label="取消政策">
                <span v-if="!detail.supplier.cancel_policy" class="desc-sub">无（下单快照未留存）</span>
                <pre v-else class="cancel-policy">{{ JSON.stringify(detail.supplier.cancel_policy, null, 0) }}</pre>
              </el-descriptions-item>
            </el-descriptions>
          </el-collapse-item>

          <!-- 四、附加品与财务 -->
          <el-collapse-item name="extra" title="四、附加品与财务">
            <div class="extra-head">
              <span class="desc-sub">附加品销售价可为负（用于冲减），保存后立即重算订单金额</span>
              <el-button size="small" type="primary" plain @click="openExtraDialog(null)">添加附加品</el-button>
            </div>
            <el-table :data="extras" size="small" border empty-text="暂无附加品">
              <el-table-column prop="name" label="名称" min-width="140" />
              <el-table-column label="销售价" width="110" align="right">
                <template #default="{ row }"><MoneyText :value="row.sale_price" /></template>
              </el-table-column>
              <el-table-column label="成本价" width="110" align="right">
                <template #default="{ row }"><MoneyText :value="row.cost_price" /></template>
              </el-table-column>
              <el-table-column prop="remark" label="备注" min-width="120" />
              <el-table-column prop="update_time" label="更新时间" width="150" />
              <el-table-column label="操作" width="110" align="center">
                <template #default="{ row }">
                  <el-button link type="primary" @click="openExtraDialog(row)">编辑</el-button>
                  <el-button link type="danger" @click="onDeleteExtra(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-collapse-item>

          <!-- 五、订单日志 -->
          <el-collapse-item name="logs" title="五、订单日志">
            <el-table :data="logs" size="small" border empty-text="暂无日志">
              <el-table-column prop="operator_name" label="操作者" width="100" />
              <el-table-column prop="create_time" label="操作时间" width="160" />
              <el-table-column prop="content" label="操作内容" min-width="240" />
              <el-table-column prop="remark" label="备注" min-width="160">
                <template #default="{ row }">{{ row.remark || '—' }}</template>
              </el-table-column>
            </el-table>
            <div class="log-pager">
              <el-pagination
                v-model:current-page="logPage"
                :page-size="logSize"
                :total="logTotal"
                layout="total, prev, pager, next"
                size="small"
                @current-change="loadLogs"
              />
            </div>
          </el-collapse-item>
        </el-collapse>
      </template>

      <el-empty v-else-if="!loading" description="订单不存在或已删除" />
    </div>

    <StatusEditDialog
      v-if="detail"
      v-model="statusDialog"
      :order-id="detail.id"
      :current-status="detail.booking.status"
      :current-status-key="detail.booking.status_key"
      :options="statusOptions"
      @updated="onStatusUpdated"
    />
    <NoteDialog v-if="detail" v-model="noteDialog" :order-id="detail.id" @added="onNoteAdded" />
    <ExtraDialog
      v-if="detail"
      v-model="extraDialog"
      :order-id="detail.id"
      :extra="editingExtra"
      @saved="onExtraSaved"
    />
  </el-drawer>
</template>

<style scoped>
.drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}

.drawer-head__title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.drawer-head__no {
  font-size: 15px;
  font-weight: 600;
}

.drawer-head__actions {
  display: flex;
  gap: 8px;
}

.detail {
  min-height: 200px;
}

.finance-row {
  display: flex;
  gap: 12px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.finance-row__item {
  flex: 1 1 160px;
  background: var(--el-fill-color-lighter);
  border-radius: 6px;
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.finance-row__item--profit {
  background: #fff7e6;
}

.finance-row__label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.finance-row__value {
  font-size: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.finance-row__value--small {
  font-size: 14px;
  font-weight: 500;
}

.finance-row__rate {
  font-size: 12px;
  font-style: normal;
  margin-left: 6px;
  color: #e67700;
}

.finance-row__sub {
  font-size: 12px;
  font-style: normal;
  color: var(--el-text-color-secondary);
  margin-left: 4px;
}

.detail__collapse :deep(.el-collapse-item__header) {
  font-weight: 600;
}

.block-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--el-text-color-regular);
  margin: 10px 0 6px;
}

.desc {
  margin-bottom: 4px;
}

.desc-sub {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  margin-left: 4px;
}

.room-tabs {
  margin-top: -4px;
}

.key-table {
  margin-top: 4px;
}

.extra-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.cancel-policy {
  margin: 0;
  font-size: 11px;
  white-space: pre-wrap;
  word-break: break-all;
}

.log-pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}
</style>
