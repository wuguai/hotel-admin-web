<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'

import { getFilterOptions, listOrders } from '@/api/order'
import type { FilterOptions, OrderListItem, OrderQuery } from '@/api/order'
import DataTable from '@/components/DataTable.vue'
import PageHeader from '@/components/PageHeader.vue'
import MoneyText from '@/components/MoneyText.vue'
import { ORDER_STATUS, orderStatusTag } from '@/utils/dict'
import OrderDetailDrawer from './OrderDetailDrawer.vue'

const loading = ref(false)
const rows = ref<OrderListItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(20)

const options = ref<FilterOptions>({ status: [], invoice_type: [] })

/** 七组筛选：三个订单号 / 酒店 / 供求 / 入住人 / 状态 / 发票 / 时间 */
const filters = reactive({
  order_no: '',
  distributor_order_id: '',
  supplier_order_id: '',
  hotel_id: '',
  hotel_name: '',
  distributor_name: '',
  supplier_name: '',
  guest_name: '',
  status_keys: [] as string[],
  invoice_types: [] as number[],
})

/** 三个时间维度：下单（含时分）、入住、离店 */
const createRange = ref<[string, string] | null>(null)
const checkInRange = ref<[string, string] | null>(null)
const checkOutRange = ref<[string, string] | null>(null)

const detailVisible = ref(false)
const currentId = ref<number | null>(null)

async function loadOptions() {
  try {
    options.value = await getFilterOptions()
  } catch {
    options.value = { status: [], invoice_type: [] }
  }
}

function buildQuery(): OrderQuery {
  const query: OrderQuery = {
    page: pageNo.value,
    size: pageSize.value,
    order_no: filters.order_no.trim(),
    distributor_order_id: filters.distributor_order_id.trim(),
    supplier_order_id: filters.supplier_order_id.trim(),
    hotel_id: filters.hotel_id,
    hotel_name: filters.hotel_name.trim(),
    distributor_name: filters.distributor_name.trim(),
    supplier_name: filters.supplier_name.trim(),
    guest_name: filters.guest_name.trim(),
    status_list: filters.status_keys.join(','),
    invoice_type_list: filters.invoice_types.join(','),
    create_time_start: createRange.value?.[0],
    create_time_end: createRange.value?.[1],
    check_in_start: checkInRange.value?.[0],
    check_in_end: checkInRange.value?.[1],
    check_out_start: checkOutRange.value?.[0],
    check_out_end: checkOutRange.value?.[1],
  }
  Object.keys(query).forEach((key) => {
    const k = key as keyof OrderQuery
    if (query[k] === '' || query[k] === undefined || query[k] === null) delete query[k]
  })
  return query
}

async function load() {
  loading.value = true
  try {
    const data = await listOrders(buildQuery())
    rows.value = data.list
    total.value = data.total
  } catch {
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function onSearch() {
  pageNo.value = 1
  load()
}

function onReset() {
  filters.order_no = ''
  filters.distributor_order_id = ''
  filters.supplier_order_id = ''
  filters.hotel_id = ''
  filters.hotel_name = ''
  filters.distributor_name = ''
  filters.supplier_name = ''
  filters.guest_name = ''
  filters.status_keys = []
  filters.invoice_types = []
  createRange.value = null
  checkInRange.value = null
  checkOutRange.value = null
  pageNo.value = 1
  load()
}

function onPageChange(page: number) {
  pageNo.value = page
  load()
}

function onSizeChange(size: number) {
  pageSize.value = size
}

function openDetail(row: OrderListItem) {
  currentId.value = row.id
  detailVisible.value = true
}

/** 详情里改过状态/金额，关闭后统一刷一次列表，避免看到旧数据 */
function onDetailClosed() {
  load()
}

function copyOrderNo(text: string) {
  navigator.clipboard
    ?.writeText(text)
    .then(() => ElMessage.success('订单号已复制'))
    .catch(() => ElMessage.warning('复制失败，请手动选择'))
}

onMounted(() => {
  loadOptions()
  load()
})
</script>

<template>
  <div class="page">
    <PageHeader title="订单管理" subtitle="订单查询、详情、状态维护与附加品管理" />

    <div class="page-card">
      <div class="filters">
        <div class="filters__group">
          <span class="filters__label">订单号</span>
          <el-input
            v-model="filters.order_no"
            placeholder="订单编号"
            clearable
            style="width: 150px"
            @keyup.enter="onSearch"
          />
          <el-input
            v-model="filters.distributor_order_id"
            placeholder="分销商订单号"
            clearable
            style="width: 150px"
            @keyup.enter="onSearch"
          />
          <el-input
            v-model="filters.supplier_order_id"
            placeholder="供应商订单号"
            clearable
            style="width: 150px"
            @keyup.enter="onSearch"
          />
        </div>

        <div class="filters__group">
          <span class="filters__label">酒店</span>
          <el-input
            v-model="filters.hotel_id"
            placeholder="母酒店 id"
            clearable
            style="width: 120px"
            @keyup.enter="onSearch"
          />
          <el-input
            v-model="filters.hotel_name"
            placeholder="母酒店名称"
            clearable
            style="width: 160px"
            @keyup.enter="onSearch"
          />
        </div>

        <div class="filters__group">
          <span class="filters__label">供求</span>
          <el-input
            v-model="filters.distributor_name"
            placeholder="分销商名称"
            clearable
            style="width: 150px"
            @keyup.enter="onSearch"
          />
          <el-input
            v-model="filters.supplier_name"
            placeholder="供应商名称"
            clearable
            style="width: 150px"
            @keyup.enter="onSearch"
          />
        </div>

        <div class="filters__group">
          <span class="filters__label">入住人</span>
          <el-input
            v-model="filters.guest_name"
            placeholder="入住人 / 联系人"
            clearable
            style="width: 150px"
            @keyup.enter="onSearch"
          />
        </div>

        <div class="filters__group">
          <span class="filters__label">状态</span>
          <el-select
            v-model="filters.status_keys"
            multiple
            collapse-tags
            collapse-tags-tooltip
            clearable
            placeholder="全部状态"
            style="width: 180px"
          >
            <el-option
              v-for="s in options.status"
              :key="s.value"
              :label="s.label"
              :value="s.value"
            />
          </el-select>
        </div>

        <div class="filters__group">
          <span class="filters__label">发票</span>
          <el-select
            v-model="filters.invoice_types"
            multiple
            collapse-tags
            clearable
            placeholder="全部发票"
            style="width: 170px"
          >
            <el-option
              v-for="i in options.invoice_type"
              :key="i.value"
              :label="i.label"
              :value="i.value"
            />
          </el-select>
        </div>

        <div class="filters__group">
          <span class="filters__label">时间</span>
          <el-date-picker
            v-model="createRange"
            type="datetimerange"
            value-format="YYYY-MM-DD HH:mm:ss"
            start-placeholder="下单时间起"
            end-placeholder="下单时间止"
            style="width: 330px"
          />
          <el-date-picker
            v-model="checkInRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="入住起"
            end-placeholder="入住止"
            style="width: 240px"
          />
          <el-date-picker
            v-model="checkOutRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="离店起"
            end-placeholder="离店止"
            style="width: 240px"
          />
        </div>

        <div class="filters__actions">
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button @click="onReset">重置</el-button>
        </div>
      </div>

      <DataTable
        v-model:page-no="pageNo"
        v-model:page-size="pageSize"
        :total="total"
        :loading="loading"
        empty-text="暂无订单"
        @update:page-no="onPageChange"
        @update:page-size="onSizeChange"
      >
        <el-table
          :data="rows"
          border
          stripe
          size="small"
          style="width: 100%"
          max-height="600"
          row-key="id"
          class="order-table"
          @row-click="openDetail"
        >
          <el-table-column label="订单信息" min-width="200" fixed>
            <template #default="{ row }">
              <div class="cell-order-no" @click.stop="copyOrderNo(row.order_no)">
                {{ row.order_no }}
              </div>
              <div class="cell-sub">{{ row.create_time || '—' }}</div>
              <div class="cell-sub">{{ row.contact_name }} · {{ row.contact_mobile }}</div>
            </template>
          </el-table-column>

          <el-table-column label="预订信息" min-width="200">
            <template #default="{ row }">
              <div class="cell-strong">{{ row.hotel_name }}</div>
              <div class="cell-sub">{{ row.room_type_name || '—' }}</div>
              <div class="cell-sub">{{ row.check_in }} ~ {{ row.check_out }}（{{ row.night_count }} 晚）</div>
              <div class="cell-sub">开票：{{ row.invoice_type_name }}</div>
            </template>
          </el-table-column>

          <el-table-column label="销售金额" width="170">
            <template #default="{ row }">
              <div class="cell-money">
                销售 <MoneyText :value="row.sale_price_total" />
              </div>
              <div class="cell-money cell-sub">
                成本 <MoneyText :value="row.cost_price_total" />
              </div>
              <div class="cell-money cell-profit">
                利润 <MoneyText :value="row.profit" />
                <span class="cell-rate">{{ row.profit_rate_text }}</span>
              </div>
            </template>
          </el-table-column>

          <el-table-column label="分销商" min-width="180">
            <template #default="{ row }">
              <div>{{ row.distributor_name || '—' }}</div>
              <div class="cell-sub">{{ row.distributor_order_id || '—' }}</div>
            </template>
          </el-table-column>

          <el-table-column label="供应商" min-width="180">
            <template #default="{ row }">
              <div>{{ row.supplier_name || '—' }}</div>
              <div class="cell-sub">{{ row.supplier_order_id || '—' }}</div>
              <div class="cell-sub">确认号 {{ row.confirm_no || '—' }}</div>
            </template>
          </el-table-column>

          <el-table-column label="订单状态" width="120" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="orderStatusTag(row.status_key)">
                {{ row.status_name }}
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column label="备注" min-width="180">
            <template #default="{ row }">
              <template v-if="row.latest_note">
                <div class="cell-note">{{ row.latest_note.content }}</div>
                <div class="cell-sub">{{ row.latest_note.create_time?.slice(0, 16) }}</div>
              </template>
              <span v-else class="cell-sub">—</span>
            </template>
          </el-table-column>

          <el-table-column label="操作" width="100" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" @click.stop="openDetail(row)">详情</el-button>
            </template>
          </el-table-column>
        </el-table>
      </DataTable>
    </div>

    <OrderDetailDrawer
      v-model="detailVisible"
      :order-id="currentId"
      @closed="onDetailClosed"
    />
  </div>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  margin-bottom: 12px;
}

.filters__group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.filters__label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.filters__actions {
  margin-left: auto;
  display: flex;
  gap: 8px;
}

.cell-order-no {
  font-weight: 600;
  color: var(--el-color-primary);
  cursor: pointer;
  line-height: 1.3;
}

.cell-strong {
  font-weight: 600;
  line-height: 1.3;
}

.cell-sub {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  line-height: 1.45;
}

.cell-money {
  line-height: 1.5;
}

.cell-profit {
  color: #e67700;
  font-weight: 600;
}

.cell-rate {
  font-size: 11px;
  margin-left: 4px;
}

.cell-note {
  font-size: 12px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.order-table :deep(.el-table__row) {
  cursor: pointer;
}
</style>
