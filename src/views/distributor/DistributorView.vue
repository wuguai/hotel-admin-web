<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

import {
  deleteDistributor,
  listDistributors,
  type DistributorItem,
} from '@/api/distributor'
import { ApiError } from '@/api/request'
import DataTable from '@/components/DataTable.vue'
import MoneyText from '@/components/MoneyText.vue'
import PageHeader from '@/components/PageHeader.vue'
import { SETTLE_TYPES, labelOf, tagOf } from '@/utils/dict'
import { useUserStore } from '@/stores/user'
import DistributorDetailDialog from './DistributorDetailDialog.vue'
import DistributorFormDialog from './DistributorFormDialog.vue'

const userStore = useUserStore()

const canCreate = computed(() => userStore.hasPerm('distributor:update'))
const canDelete = computed(() => userStore.hasPerm('distributor:delete'))
const canQuota = computed(() => userStore.hasPerm('distributor:quota'))

const loading = ref(false)
const rows = ref<DistributorItem[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(20)

const filters = reactive({
  distributor_code: '',
  distributor_name: '',
})

const formVisible = ref(false)
const detailVisible = ref(false)
const detailId = ref<number | null>(null)

async function load() {
  loading.value = true
  try {
    const data = await listDistributors({
      page: page.value,
      size: size.value,
      distributor_code: filters.distributor_code || undefined,
      distributor_name: filters.distributor_name || undefined,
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
  filters.distributor_code = ''
  filters.distributor_name = ''
  search()
}

watch([page, size], load)

onMounted(load)

function openDetail(row: DistributorItem) {
  detailId.value = row.id
  detailVisible.value = true
}

async function remove(row: DistributorItem) {
  try {
    await ElMessageBox.confirm(
      `确认删除「${row.distributor_name}」？只有没有任何余额记录的分销商才能删除。`,
      '删除分销商',
      { type: 'warning', confirmButtonText: '删除' },
    )
  } catch {
    return
  }

  try {
    await deleteDistributor(row.id)
    ElMessage.success('分销商已删除')
    load()
  } catch (error) {
    if (error instanceof ApiError && error.code === 40001) {
      const refs = (error.data as { refs?: Record<string, number> } | null)?.refs ?? {}
      const detail = Object.entries(refs)
        .map(([key, count]) => `${key === 'quota_logs' ? '余额变更明细' : key}：${count} 条`)
        .join('<br/>')
      await ElMessageBox.alert(
        `该分销商已有以下数据，无法删除：<br/><br/>${detail}<br/><br/>如不再合作，请保留记录供对账。`,
        '无法删除',
        { dangerouslyUseHTMLString: true, type: 'warning' },
      )
    }
  }
}
</script>

<template>
  <div class="page">
    <PageHeader title="分销商管理" subtitle="分销商主体、结算方式与充值余额管理">
      <template #actions>
        <el-button v-if="canCreate" type="primary" @click="formVisible = true">新建分销商</el-button>
      </template>
    </PageHeader>

    <div class="page-card">
      <el-form inline class="filter-bar" @submit.prevent="search">
        <el-form-item label="分销商 ID">
          <el-input
            v-model="filters.distributor_code"
            placeholder="精准输入分销商 ID"
            clearable
            style="width: 200px"
            @keyup.enter="search"
          />
        </el-form-item>
        <el-form-item label="分销商名称">
          <el-input
            v-model="filters.distributor_name"
            placeholder="请输入分销商名称"
            clearable
            style="width: 200px"
            @keyup.enter="search"
          />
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
        empty-text="暂无分销商，点击右上角新建"
      >
        <el-table :data="rows" row-key="id" border stripe>
          <el-table-column label="分销商名称" min-width="200" fixed="left">
            <template #default="{ row }">
              <div class="name-cell">
                <span class="name-cell__main">{{ row.distributor_name }}</span>
                <span class="name-cell__code">{{ row.distributor_code }}</span>
              </div>
            </template>
          </el-table-column>

          <el-table-column label="结算方式" width="100">
            <template #default="{ row }">
              <el-tag :type="tagOf(SETTLE_TYPES, row.settle_type)" size="small">
                {{ row.settle_type_name }}
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column label="是否支持授信" width="110">
            <template #default="{ row }">
              {{ row.credit_enabled_name }}
            </template>
          </el-table-column>

          <el-table-column label="充值余额" width="120" align="right">
            <template #default="{ row }">
              <MoneyText :value="row.balance" />
            </template>
          </el-table-column>

          <el-table-column label="信用额度" width="110" align="right">
            <template #default="{ row }">
              <MoneyText :value="row.credit_limit" />
            </template>
          </el-table-column>

          <el-table-column label="已用额度" width="110" align="right">
            <template #default="{ row }">
              <MoneyText :value="row.credit_used" />
            </template>
          </el-table-column>

          <el-table-column label="可用额度" width="110" align="right">
            <template #default="{ row }">
              <MoneyText :value="row.credit_available" />
            </template>
          </el-table-column>

          <el-table-column label="分销商联系人" width="110">
            <template #default="{ row }">
              {{ row.contact_name || '—' }}
            </template>
          </el-table-column>

          <el-table-column prop="contact_mobile" label="联系电话" width="130" />

          <el-table-column label="操作" width="130" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openDetail(row)">查看</el-button>
              <el-button v-if="canDelete" link type="danger" @click="remove(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </DataTable>
    </div>

    <DistributorFormDialog v-model="formVisible" @saved="load" />
    <DistributorDetailDialog
      v-model="detailVisible"
      :distributor-id="detailId"
      :can-quota="canQuota"
      @saved="load"
    />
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
