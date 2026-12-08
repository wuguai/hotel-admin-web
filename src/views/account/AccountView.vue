<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

import {
  changeAccountStatus,
  deleteAccount,
  listAccounts,
  listMenuRoleOptions,
  type AccountItem,
  type MenuRoleOption,
} from '@/api/account'
import DataTable from '@/components/DataTable.vue'
import PageHeader from '@/components/PageHeader.vue'
import { useUserStore } from '@/stores/user'
import AccountFormDialog from './AccountFormDialog.vue'
import ResetPwdDialog from './ResetPwdDialog.vue'

const userStore = useUserStore()

const canCreate = computed(() => userStore.hasPerm('account:create'))
const canUpdate = computed(() => userStore.hasPerm('account:update'))
const canDelete = computed(() => userStore.hasPerm('account:delete'))
const canResetPwd = computed(() => userStore.hasPerm('account:reset-pwd'))
const canGrant = computed(() => userStore.hasPerm('account:grant'))

const loading = ref(false)
const rows = ref<AccountItem[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(20)

const filters = reactive({
  keyword: '',
  status: undefined as number | undefined,
  role_id: undefined as number | undefined,
})

const roleOptions = ref<MenuRoleOption[]>([])

const formVisible = ref(false)
const editing = ref<AccountItem | null>(null)
const pwdVisible = ref(false)
const pwdTarget = ref<AccountItem | null>(null)

/** 当前登录人不能停用/删除自己（后端也会拦，这里先禁掉避免无谓报错） */
function isSelf(row: AccountItem): boolean {
  return row.id === userStore.profile?.user_id
}

async function load() {
  loading.value = true
  try {
    const data = await listAccounts({
      page: page.value,
      size: size.value,
      keyword: filters.keyword || undefined,
      status: filters.status,
      role_id: filters.role_id,
    })
    rows.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

async function loadRoleOptions() {
  roleOptions.value = await listMenuRoleOptions()
}

function search() {
  page.value = 1
  load()
}

function resetFilters() {
  filters.keyword = ''
  filters.status = undefined
  filters.role_id = undefined
  search()
}

watch([page, size], load)

onMounted(async () => {
  await Promise.all([load(), loadRoleOptions()])
})

function openCreate() {
  editing.value = null
  formVisible.value = true
}

function openEdit(row: AccountItem) {
  editing.value = row
  formVisible.value = true
}

function openReset(row: AccountItem) {
  pwdTarget.value = row
  pwdVisible.value = true
}

async function toggleStatus(row: AccountItem) {
  const next = row.status === 1 ? 0 : 1
  const action = next === 1 ? '启用' : '停用'
  try {
    await ElMessageBox.confirm(
      next === 1
        ? `确认启用「${row.user_name}」？启用后可正常登录。`
        : `确认停用「${row.user_name}」？停用后该账号立即下线，已登录会话全部失效。`,
      `${action}账号`,
      { type: 'warning' },
    )
  } catch {
    return
  }

  await changeAccountStatus(row.user_no, next)
  ElMessage.success(`已${action}`)
  load()
}

async function remove(row: AccountItem) {
  try {
    await ElMessageBox.confirm(
      `确认删除「${row.user_name}（${row.account}）」？删除为逻辑删除，账号不可再次使用。`,
      '删除账号',
      { type: 'warning', confirmButtonText: '删除' },
    )
  } catch {
    return
  }

  await deleteAccount(row.user_no)
  ElMessage.success('账号已删除')
  load()
}
</script>

<template>
  <div class="page">
    <PageHeader title="账号管理" subtitle="后台账号、菜单角色分配与密码重置">
      <template #actions>
        <el-button v-if="canCreate" type="primary" @click="openCreate">新建账号</el-button>
      </template>
    </PageHeader>

    <div class="page-card">
      <el-form inline class="filter-bar" @submit.prevent="search">
        <el-form-item label="关键词">
          <el-input
            v-model="filters.keyword"
            placeholder="姓名 / 账号"
            clearable
            style="width: 200px"
            @keyup.enter="search"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="filters.status" placeholder="全部" clearable style="width: 120px">
            <el-option label="启用" :value="1" />
            <el-option label="停用" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item label="菜单功能">
          <el-select v-model="filters.role_id" placeholder="全部" clearable style="width: 160px">
            <el-option
              v-for="role in roleOptions"
              :key="role.role_id"
              :label="role.role_name"
              :value="role.role_id"
            />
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
        empty-text="暂无账号，点击右上角新建"
      >
        <el-table :data="rows" row-key="id" border stripe>
          <el-table-column prop="user_name" label="姓名" width="120" />
          <el-table-column prop="account" label="账号" width="140" />

          <el-table-column label="密码" width="110">
            <template #default>
              <span class="pwd-mask">••••••••</span>
            </template>
          </el-table-column>

          <el-table-column label="菜单功能" min-width="240">
            <template #default="{ row }">
              <template v-if="row.menu_names.length">
                <el-tag
                  v-for="name in row.menu_names"
                  :key="name"
                  size="small"
                  class="menu-tag"
                >
                  {{ name }}
                </el-tag>
              </template>
              <span v-else class="text-sub">—</span>
            </template>
          </el-table-column>

          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
                {{ row.status === 1 ? '启用' : '停用' }}
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column label="最近登录" width="160">
            <template #default="{ row }">
              <span class="text-sub">{{ row.last_login_at || '—' }}</span>
            </template>
          </el-table-column>

          <el-table-column label="操作" width="270" fixed="right">
            <template #default="{ row }">
              <el-button v-if="canUpdate" link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button v-if="canResetPwd" link type="primary" @click="openReset(row)">
                重置密码
              </el-button>
              <el-button
                v-if="canUpdate"
                link
                :type="row.status === 1 ? 'warning' : 'success'"
                :disabled="isSelf(row)"
                @click="toggleStatus(row)"
              >
                {{ row.status === 1 ? '停用' : '启用' }}
              </el-button>
              <el-button
                v-if="canDelete && row.builtin === 0"
                link
                type="danger"
                :disabled="isSelf(row)"
                @click="remove(row)"
              >
                删除
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </DataTable>
    </div>

    <AccountFormDialog
      v-model="formVisible"
      :account="editing"
      :roles="roleOptions"
      :can-grant="canGrant"
      @saved="load"
    />
    <ResetPwdDialog v-model="pwdVisible" :account="pwdTarget" />
  </div>
</template>

<style scoped>
.filter-bar {
  margin-bottom: 4px;
}

.menu-tag {
  margin-right: 4px;
}

.pwd-mask {
  letter-spacing: 2px;
  color: var(--adm-text-sub);
}
</style>
