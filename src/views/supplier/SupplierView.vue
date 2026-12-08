<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

import {
  changeSupplierStatus,
  deleteSupplier,
  listSuppliers,
  type SupplierItem,
  type SupplierRefs,
} from '@/api/supplier'
import { ApiError } from '@/api/request'
import DataTable from '@/components/DataTable.vue'
import PageHeader from '@/components/PageHeader.vue'
import { useUserStore } from '@/stores/user'
import SupplierFormDialog from './SupplierFormDialog.vue'

const userStore = useUserStore()

const canCreate = computed(() => userStore.hasPerm('supplier:create'))
const canUpdate = computed(() => userStore.hasPerm('supplier:update'))
const canDelete = computed(() => userStore.hasPerm('supplier:delete'))

const loading = ref(false)
const rows = ref<SupplierItem[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(20)

const filters = reactive({
  keyword: '',
  status: undefined as number | undefined,
})

const formVisible = ref(false)
const editing = ref<SupplierItem | null>(null)

/** 引用表 → 中文名，删除被拒时展示 */
const REF_LABELS: Record<string, string> = {
  hotels: '供应商酒店',
  room_types: '供应商房型',
  sync_tasks: '同步任务',
  quote_snapshots: '报价快照',
  orders: '订单',
}

async function load() {
  loading.value = true
  try {
    const data = await listSuppliers({
      page: page.value,
      size: size.value,
      keyword: filters.keyword || undefined,
      status: filters.status,
    })
    rows.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

function search() {
  page.value = 1
  load()
}

function resetFilters() {
  filters.keyword = ''
  filters.status = undefined
  search()
}

watch([page, size], load)

onMounted(load)

function openCreate() {
  editing.value = null
  formVisible.value = true
}

function openEdit(row: SupplierItem) {
  editing.value = row
  formVisible.value = true
}

async function toggleStatus(row: SupplierItem) {
  const next = row.status === 1 ? 0 : 1
  const action = next === 1 ? '启用' : '停用'
  try {
    await ElMessageBox.confirm(
      next === 1
        ? `确认启用「${row.supplier_name}」？启用后会重新参与报价与下单。`
        : `确认停用「${row.supplier_name}」？停用后该供应商不再参与报价与下单，存量订单不受影响。`,
      `${action}供应商`,
      { type: 'warning' },
    )
  } catch {
    return
  }

  await changeSupplierStatus(row.id, next)
  ElMessage.success(`已${action}`)
  load()
}

async function remove(row: SupplierItem) {
  try {
    await ElMessageBox.confirm(
      `确认删除「${row.supplier_name}（${row.supplier_code}）」？删除为物理删除，不可恢复。`,
      '删除供应商',
      { type: 'warning', confirmButtonText: '删除' },
    )
  } catch {
    return
  }

  try {
    await deleteSupplier(row.id)
    ElMessage.success('供应商已删除')
    load()
  } catch (error) {
    // 有引用时后端返回 40001 + refs；普通错误已由拦截器提示，这里只补充明细
    if (error instanceof ApiError && error.code === 40001) {
      const refs = (error.data as SupplierRefs | null)?.refs ?? {}
      const detail = Object.entries(refs)
        .map(([key, count]) => `${REF_LABELS[key] ?? key}：${count} 条`)
        .join('<br/>')
      await ElMessageBox.alert(
        `该供应商已被以下数据引用，无法删除：<br/><br/>${detail}<br/><br/>如不再使用，请改为<b>停用</b>。`,
        '无法删除',
        { dangerouslyUseHTMLString: true, type: 'warning' },
      )
    }
  }
}
</script>

<template>
  <div class="page">
    <PageHeader title="供应商管理" subtitle="供应商主体与接口配置维护">
      <template #actions>
        <el-button v-if="canCreate" type="primary" @click="openCreate">新建供应商</el-button>
      </template>
    </PageHeader>

    <div class="page-card">
      <el-form inline class="filter-bar" @submit.prevent="search">
        <el-form-item label="关键词">
          <el-input
            v-model="filters.keyword"
            placeholder="名称 / 编码"
            clearable
            style="width: 220px"
            @keyup.enter="search"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="filters.status" placeholder="全部" clearable style="width: 120px">
            <el-option label="启用" :value="1" />
            <el-option label="停用" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search">查询</el-button>
          <el-button @click="resetFilters">重置</el-button>
        </el-form-item>
      </el-form>

      <DataTable
        v-model:page-no="page"
        v-model:page-size="size"
        :total="total"
        :loading="loading"
        empty-text="暂无供应商，点击右上角新建"
      >
        <el-table :data="rows" row-key="id" border stripe>
          <el-table-column label="供应商名称" min-width="240">
            <template #default="{ row }">
              <div class="name-cell">
                <span class="name-cell__main">{{ row.supplier_name }}</span>
                <span class="name-cell__code">{{ row.supplier_code }}</span>
              </div>
            </template>
          </el-table-column>

          <el-table-column prop="contact_mobile" label="联系方式" width="180" />

          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
                {{ row.status === 1 ? '启用' : '停用' }}
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column label="操作" width="200" fixed="right">
            <template #default="{ row }">
              <el-button v-if="canUpdate" link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button
                v-if="canUpdate"
                link
                :type="row.status === 1 ? 'warning' : 'success'"
                @click="toggleStatus(row)"
              >
                {{ row.status === 1 ? '停用' : '启用' }}
              </el-button>
              <el-button v-if="canDelete" link type="danger" @click="remove(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </DataTable>
    </div>

    <SupplierFormDialog v-model="formVisible" :supplier="editing" @saved="load" />
  </div>
</template>

<style scoped>
.filter-bar {
  margin-bottom: 4px;
}

.name-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.name-cell__main {
  font-weight: 500;
}

.name-cell__code {
  color: var(--adm-text-sub);
  font-size: 12px;
}
</style>
