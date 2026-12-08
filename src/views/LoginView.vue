<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

import { login } from '@/api/auth'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const formRef = ref<FormInstance>()
const loading = ref(false)
const form = reactive({ account: '', password: '' })

const rules: FormRules = {
  account: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

async function onSubmit() {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  loading.value = true
  try {
    const result = await login(form.account.trim(), form.password)
    userStore.setLogin(result)
    ElMessage.success('登录成功')

    const redirect = (route.query.redirect as string) || '/library'
    await router.replace(redirect)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login">
    <div class="login__card">
      <div class="login__brand">
        <span class="login__mark">H</span>
        <h1 class="login__title">酒店分销 · 管理后台</h1>
        <p class="login__subtitle">请使用后台账号登录</p>
      </div>

      <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @submit.prevent="onSubmit">
        <el-form-item label="账号" prop="account">
          <el-input v-model="form.account" placeholder="请输入账号" autocomplete="username" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            show-password
            autocomplete="current-password"
            @keyup.enter="onSubmit"
          />
        </el-form-item>
        <el-button type="primary" class="login__submit" :loading="loading" @click="onSubmit">
          登录
        </el-button>
      </el-form>
    </div>
  </div>
</template>

<style scoped lang="scss">
.login {
  height: 100%;
  display: grid;
  place-items: center;
  background: linear-gradient(160deg, #19263c 0%, #22314c 55%, #2b3f60 100%);
}

.login__card {
  width: 380px;
  padding: 32px 32px 28px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 18px 50px rgba(9, 18, 33, 0.35);
}

.login__brand {
  text-align: center;
  margin-bottom: 22px;
}

.login__mark {
  display: inline-grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--adm-blue);
  color: #fff;
  font-weight: 700;
  font-size: 18px;
}

.login__title {
  margin: 12px 0 4px;
  font-size: 18px;
}

.login__subtitle {
  margin: 0;
  color: var(--adm-text-sub);
  font-size: 13px;
}

.login__submit {
  width: 100%;
  margin-top: 4px;
}
</style>
