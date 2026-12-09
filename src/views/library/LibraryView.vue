<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { AxiosError } from 'axios'

import { getHotelSyncTask, listHotels, syncHotels } from '@/api/hotel'
import type { HotelItem, HotelQuery, SyncTaskItem } from '@/api/hotel'
import { listSupplierOptions } from '@/api/supplier'
import type { SupplierOption } from '@/api/supplier'
import DataTable from '@/components/DataTable.vue'
import PageHeader from '@/components/PageHeader.vue'
import { HOTEL_STATUS, labelOf, tagOf } from '@/utils/dict'

const router = useRouter()

const loading = ref(false)
const rows = ref<HotelItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(20)

const filters = reactive({
  hotel_id: '',
  hotel_name: '',
  region: '',
  status: '' as string | number,
  supplier_id: '' as string | number,
  supplier_hotel_id: '',
})

const suppliers = ref<SupplierOption[]>([])
const syncing = ref(false)
const syncProgress = ref('')


/** 供应商下拉走「引用读」接口，不再依赖供应商管理列表的 supplier.list */
async function loadSuppliers() {
  try {
    const data = await listSupplierOptions()
    suppliers.value = data.list
  } catch {
    suppliers.value = []
    ElMessage.warning('供应商选项加载失败，请稍后重试')
  }
}

async function load(params: HotelQuery = {}) {
  loading.value = true
  try {
    const query: HotelQuery = {
      page: pageNo.value,
      size: pageSize.value,
      ...params,
    }
    // 空串不下发，避免后端把 "" 当成有效筛选值
    Object.keys(query).forEach((k) => {
      const key = k as keyof HotelQuery
      if (query[key] === '' || query[key] === null || query[key] === undefined) delete query[key]
    })
    const data = await listHotels(query)
    rows.value = data.list
    total.value = data.total
  } catch {
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function buildQuery(): HotelQuery {
  return {
    hotel_id: filters.hotel_id,
    hotel_name: filters.hotel_name.trim(),
    region: filters.region.trim(),
    status: filters.status,
    supplier_id: filters.supplier_id,
    supplier_hotel_id: filters.supplier_hotel_id.trim(),
  }
}

function onSearch() {
  pageNo.value = 1
  load(buildQuery())
}

function onReset() {
  filters.hotel_id = ''
  filters.hotel_name = ''
  filters.region = ''
  filters.status = ''
  filters.supplier_id = ''
  filters.supplier_hotel_id = ''
  pageNo.value = 1
  load()
}

function onPageChange(page: number) {
  pageNo.value = page
  load(buildQuery())
}

function onSizeChange(size: number) {
  pageSize.value = size
}

function openQuote(hotel: HotelItem) {
  router.push({ name: 'library-quote', params: { hotelId: hotel.id } })
}

/** 同步任务类型：与后端 `SyncTaskType` 对齐（models/enums.py） */
const SYNC_TASK_TYPE = {
  HOTEL_ID_LIST: 1,
  HOTEL_DETAIL: 2,
  ROOM_TYPE: 3,
} as const

/**
 * 汇总三条任务的成功/失败数。
 *
 * 「酒店 ID 列表」与「酒店详情」跑的是同一批酒店，直接把两者的 success_count
 * 相加会让酒店数翻倍（83 家会显示成 166），所以**每个供应商只取一个酒店口径**
 * （两者取较大值，防止某一步少处理了几家）；房型按「条」单独统计，不与酒店混算。
 */
function summarizeTasks(tasks: SyncTaskItem[]): { hotel: number; roomType: number; fail: number } {
  const hotelBySupplier = new Map<number, number>()
  const hotelFailBySupplier = new Map<number, number>()
  let roomType = 0
  let roomTypeFail = 0

  for (const task of tasks) {
    const success = task.success_count ?? 0
    const fail = task.fail_count ?? 0
    if (task.task_type === SYNC_TASK_TYPE.ROOM_TYPE) {
      roomType += success
      roomTypeFail += fail
      continue
    }
    const isHotelTask =
      task.task_type === SYNC_TASK_TYPE.HOTEL_ID_LIST || task.task_type === SYNC_TASK_TYPE.HOTEL_DETAIL
    if (!isHotelTask) continue
    hotelBySupplier.set(task.supplier_id, Math.max(hotelBySupplier.get(task.supplier_id) ?? 0, success))
    hotelFailBySupplier.set(task.supplier_id, Math.max(hotelFailBySupplier.get(task.supplier_id) ?? 0, fail))
  }

  const sum = (map: Map<number, number>) => [...map.values()].reduce((a, b) => a + b, 0)
  return { hotel: sum(hotelBySupplier), roomType, fail: sum(hotelFailBySupplier) + roomTypeFail }
}

/**
 * 轮询同步任务直到全部结束。
 *
 * 关键：403/404 是确定性失败，必须立即退出——把它们当成「未完成」会每 2 秒
 * 重试一次直到 120 秒超时，既刷屏又让按钮一直转圈。
 */
type PollOutcome =
  | { kind: 'done'; hotel: number; roomType: number; fail: number }
  | { kind: 'timeout' | 'denied' | 'missing' | 'error' }

async function pollTasks(taskIds: number[]): Promise<PollOutcome> {
  const deadline = Date.now() + 120000
  let failures = 0

  while (Date.now() < deadline) {
    try {
      const tasks = await Promise.all(taskIds.map((id) => getHotelSyncTask(id)))
      failures = 0
      const pending = tasks.filter((t) => t.status === 0 || t.status === 1)
      if (!pending.length) {
        return { kind: 'done', ...summarizeTasks(tasks) }
      }
      syncProgress.value = `同步中：${taskIds.length - pending.length}/${taskIds.length} 个任务已完成`
    } catch (err) {
      const status = (err as AxiosError)?.response?.status
      if (status === 403) return { kind: 'denied' }
      if (status === 404) return { kind: 'missing' }
      failures += 1
      if (failures >= 3) return { kind: 'error' }
    }
    await new Promise((resolve) => setTimeout(resolve, 2000))
  }
  return { kind: 'timeout' }
}

async function onSync() {
  try {
    await ElMessageBox.confirm(
      '将从已启用的供应商拉取酒店列表、详情与房型，覆盖母酒店的名称、地址、坐标、电话，并把供应商下架的酒店同步为下架。是否继续？',
      '母酒店信息同步',
      { type: 'warning', confirmButtonText: '开始同步', cancelButtonText: '取消' },
    )
  } catch {
    return
  }

  syncing.value = true
  syncProgress.value = '正在提交同步任务…'
  try {
    const data = await syncHotels({})
    const taskIds = data.queued.flatMap((q) => q.task_ids)
    if (data.skipped.length) {
      ElMessage.warning(`${data.skipped.map((s) => s.supplier_name).join('、')} 正在同步中，已跳过`)
    }
    if (!taskIds.length) {
      ElMessage.warning('没有可执行的同步任务')
      return
    }

    const outcome = await pollTasks(taskIds)
    if (outcome.kind === 'done') {
      ElMessage.success(
        `同步完成：酒店 ${outcome.hotel} 家、房型 ${outcome.roomType} 条，失败 ${outcome.fail} 项`,
      )
    } else if (outcome.kind === 'timeout') {
      ElMessage.info('同步任务已提交，仍在后台执行，可稍后刷新查看')
    } else if (outcome.kind === 'denied') {
      ElMessage.warning('无权查看同步进度，任务已在后台执行，请稍后刷新列表')
    } else if (outcome.kind === 'missing') {
      ElMessage.warning('同步任务记录不存在，请刷新列表查看结果')
    } else {
      ElMessage.warning('同步进度查询失败，任务可能仍在后台执行')
    }
    onSearch()
  } finally {
    syncing.value = false
    syncProgress.value = ''
  }
}

onMounted(() => {
  loadSuppliers()
  load()
})
</script>

<template>
  <div class="page">
    <PageHeader title="公共库管理" subtitle="酒店母库信息查询、母酒店同步与直连报价">
      <template #actions>
        <span v-if="syncProgress" class="sync-progress">{{ syncProgress }}</span>
        <el-button type="primary" :loading="syncing" @click="onSync">母酒店信息同步</el-button>
      </template>
    </PageHeader>

    <div class="page-card">
      <div class="filters">
        <el-input
          v-model="filters.hotel_name"
          placeholder="母酒店名称（模糊）"
          clearable
          style="width: 200px"
          @keyup.enter="onSearch"
        />
        <el-input
          v-model="filters.hotel_id"
          placeholder="母酒店 id（精准）"
          clearable
          style="width: 170px"
          @keyup.enter="onSearch"
        />
        <el-input
          v-model="filters.region"
          placeholder="地区（模糊搜索城市）"
          clearable
          style="width: 180px"
          @keyup.enter="onSearch"
        />
        <el-select v-model="filters.status" placeholder="酒店状态" clearable style="width: 140px">
          <el-option
            v-for="item in HOTEL_STATUS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>

        <div class="filters__pair">
          <el-select
            v-model="filters.supplier_id"
            placeholder="选择供应商"
            clearable
            filterable
            style="width: 170px"
          >
            <el-option
              v-for="s in suppliers"
              :key="s.id"
              :label="
                s.status === 0
                  ? `${s.supplier_name}（${s.supplier_code}·停用）`
                  : `${s.supplier_name}（${s.supplier_code}）`
              "
              :value="s.id"
            />
          </el-select>
          <el-input
            v-model="filters.supplier_hotel_id"
            placeholder="供应商母酒店 id（精准）"
            clearable
            style="width: 210px"
            :disabled="!filters.supplier_id"
            @keyup.enter="onSearch"
          />
        </div>

        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button @click="onReset">重置</el-button>
      </div>

      <DataTable
        v-model:page-no="pageNo"
        v-model:page-size="pageSize"
        :total="total"
        :loading="loading"
        empty-text="暂无酒店，可先执行母酒店信息同步"
        @update:page-no="onPageChange"
        @update:page-size="onSizeChange"
      >
        <el-table :data="rows" border stripe size="small" style="width: 100%" max-height="620">
          <el-table-column label="母酒店 id" width="90" fixed>
            <template #default="{ row }">{{ row.id }}</template>
          </el-table-column>

          <el-table-column label="母酒店名称" min-width="190" fixed>
            <template #default="{ row }">
              <div class="cell-strong">{{ row.hotel_name_cn }}</div>
              <div class="cell-sub">{{ row.hotel_name_en || '—' }}</div>
            </template>
          </el-table-column>

          <el-table-column label="电话" width="150">
            <template #default="{ row }">{{ row.phone || '—' }}</template>
          </el-table-column>

          <el-table-column label="星级" width="72" align="center">
            <template #default="{ row }">
              <span v-if="row.star_level">{{ row.star_level }} 星</span>
              <span v-else class="cell-sub">—</span>
            </template>
          </el-table-column>

          <el-table-column label="国家城市" width="130">
            <template #default="{ row }">
              <div>{{ row.country_name || '—' }}</div>
              <div class="cell-sub">{{ row.city_name || '—' }}</div>
            </template>
          </el-table-column>

          <el-table-column label="品牌" width="110">
            <template #default="{ row }">
              <span v-if="row.brand">{{ row.brand }}</span>
              <span v-else class="cell-sub">—</span>
            </template>
          </el-table-column>

          <el-table-column label="地址" min-width="220">
            <template #default="{ row }">
              <div>{{ row.address || '—' }}</div>
              <div class="cell-sub">{{ row.address_en || '—' }}</div>
            </template>
          </el-table-column>

          <el-table-column label="状态" width="92" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="tagOf(HOTEL_STATUS, row.status)">
                {{ labelOf(HOTEL_STATUS, row.status) }}
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column label="坐标" width="160">
            <template #default="{ row }">
              <div class="cell-sub">经 {{ row.longitude || '—' }}</div>
              <div class="cell-sub">纬 {{ row.latitude || '—' }}</div>
            </template>
          </el-table-column>

          <el-table-column label="渠道母酒店 id" min-width="200">
            <template #default="{ row }">
              <div v-if="!row.supplier_hotels.length" class="cell-sub">未映射</div>
              <div
                v-for="ch in row.supplier_hotels"
                :key="ch.supplier_name + ch.supplier_hotel_id"
                class="channel-row"
              >
                <span class="channel-row__name">{{ ch.supplier_name }}</span>
                <span class="channel-row__sep">：</span>
                <span class="channel-row__id">{{ ch.supplier_hotel_id }}</span>
              </div>
            </template>
          </el-table-column>

          <el-table-column label="操作" width="110" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" @click="openQuote(row)">直连报价</el-button>
            </template>
          </el-table-column>
        </el-table>
      </DataTable>
    </div>

  </div>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
}

.filters__pair {
  display: flex;
  gap: 8px;
  align-items: center;
  padding-left: 8px;
  border-left: 1px dashed var(--el-border-color);
}

.sync-progress {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-right: 8px;
}

.cell-strong {
  font-weight: 600;
  line-height: 1.3;
}

.cell-sub {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  line-height: 1.4;
}

.channel-row {
  font-size: 12px;
  line-height: 1.5;
  white-space: nowrap;
}

.channel-row__name {
  color: var(--el-text-color-regular);
}

.channel-row__id {
  color: var(--el-color-primary);
  font-variant-numeric: tabular-nums;
}
</style>
