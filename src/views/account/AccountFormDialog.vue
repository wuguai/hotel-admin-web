<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

import { createAccount, updateAccount, type AccountItem, type MenuRoleOption } from '@/api/account'
import { accountIssues, passwordIssues } from '@/utils/validate'

const props = defineProps<{
  modelValue: boolean
  /** null = 新建 */
  account: AccountItem | null
  roles: MenuRoleOption[]
  /** 是否具备 account:grant；为 false 时菜单功能只读 */
  canGrant: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const isEdit = computed(() => props.account !== null)
const formRef = ref<FormInstance>()
const submitting = ref(false)

const form = reactive({
  user_name: '',
  account: '',
  password: '',
  role_ids: [] as number[],
  status: 1,
})

const rules = computed<FormRules>(() => ({
  user_name: [
    { required: true, message: '请输入姓名', trigger: 'blur' },
    { max: 50, message: '姓名不超过 50 字', trigger: 'blur' },
  ],
  account: [
    {
      validator: (_rule, value: string, callback) => {
        const message = accountIssues(value ?? '')
        callback(message ? new Error(message) : undefined)
      },
      trigger: 'blur',
    },
  ],
  password: isEdit.value
    ? []
    : [
        {
          validator: (_rule, value: string, callback) => {
            const reasons = passwordIssues(value ?? '')
            callback(reasons.length ? new Error(`密码需${reasons.join('、')}`) : undefined)
          },
          trigger: 'blur',
        },
      ],
  role_ids: [
    {
      validator: (_rule, value: number[], callback) => {
        callback(value && value.length ? undefined : new Error('请至少勾选一个菜单功能'))
      },
      trigger: 'change',
    },
  ],
}))

/** 每次打开重置表单：编辑填当前值，新建清空 */
watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    formRef.value?.clearValidate()

    if (props.account) {
      form.user_name = props.account.user_name
      form.account = props.account.account
      form.password = ''
      form.role_ids = [...props.account.role_ids]
      form.status = props.account.status
    } else {
      form.user_name = ''
      form.account = ''
      form.password = ''
      form.role_ids = []
      form.status = 1
    }
  },
)

async function submit() {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    if (isEdit.value && props.account) {
      await updateAccount(props.account.user_no, {
        user_name: form.user_name,
        status: form.status,
        // 没有 grant 权限时不传角色，避免后端 403
        ...(props.canGrant ? { role_ids: form.role_ids } : {}),
      })
      ElMessage.success('保存成功')
    } else {
      await createAccount({
        user_name: form.user_name,
        account: form.account,
        password: form.password,
        role_ids: form.role_ids,
        status: form.status,
      })
      ElMessage.success('账号创建成功')
    }
    visible.value = false
    emit('saved')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="isEdit ? '编辑账号' : '新建账号'"
    width="560px"
    :close-on-click-modal="false"
    destroy-on-close
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="92px">
      <el-form-item label="姓名" prop="user_name">
        <el-input v-model="form.user_name" placeholder="请输入姓名" maxlength="50" show-word-limit />
      </el-form-item>

      <el-form-item label="登录账号" prop="account">
        <el-input
          v-model="form.account"
          :disabled="isEdit"
          placeholder="3–64 位，不含空格"
          maxlength="64"
        />
        <p v-if="isEdit" class="text-sub form-tip">账号创建后不可修改</p>
      </el-form-item>

      <el-form-item v-if="!isEdit" label="初始密码" prop="password">
        <el-input v-model="form.password" type="password" show-password placeholder="至少 10 位，含大小写字母、数字、特殊字符" />
        <p class="text-sub form-tip">首次登录会强制修改密码</p>
      </el-form-item>

      <el-form-item label="菜单功能" prop="role_ids">
        <el-checkbox-group v-model="form.role_ids" :disabled="!canGrant">
          <el-checkbox v-for="role in roles" :key="role.role_id" :value="role.role_id">
            {{ role.role_name }}
            <span class="text-sub">（{{ role.menu_names.join('、') }}）</span>
          </el-checkbox>
        </el-checkbox-group>
        <p v-if="!canGrant" class="text-sub form-tip">无「分配角色」权限，菜单功能不可修改</p>
      </el-form-item>

      <el-form-item label="状态">
        <el-switch v-model="form.status" :active-value="1" :inactive-value="0" />
        <span class="text-sub form-tip" style="margin-left: 12px">停用后该账号立即下线</span>
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submit">
        {{ isEdit ? '保存' : '确定' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.form-tip {
  margin: 4px 0 0;
  line-height: 1.4;
}
</style>
