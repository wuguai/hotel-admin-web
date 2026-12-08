<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

import {
  createSupplier,
  updateSupplier,
  type SupplierItem,
} from '@/api/supplier'
import { baseUrlIssues } from '@/utils/validate'

const props = defineProps<{
  modelValue: boolean
  /** null = 新建 */
  supplier: SupplierItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const isEdit = computed(() => props.supplier !== null)
const formRef = ref<FormInstance>()
const submitting = ref(false)

/** 适配器下拉：与后端 `integrations/factory` 已注册的实现一致 */
const ADAPTERS = [
  { value: 'xiangdo_v2', label: 'xiangdo_v2（真实供应商）' },
  { value: 'mock_v1', label: 'mock_v1（联调 Mock）' },
]

const form = reactive({
  supplier_code: '',
  supplier_name: '',
  contact_mobile: '',
  adapter_key: 'xiangdo_v2',
  base_url: '',
  wid: '',
  api_key: '',
  token_ttl_seconds: 3600,
  token_cache_seconds: 3000,
  timeout_ms: 10000,
  retry_times: 2,
  qps_limit: 20,
  status: 1,
  remark: '',
})

const rules = computed<FormRules>(() => ({
  supplier_code: [
    { required: true, message: '请输入供应商编码', trigger: 'blur' },
    { min: 2, max: 32, message: '编码长度 2–32 位', trigger: 'blur' },
  ],
  supplier_name: [{ required: true, message: '请输入供应商名称', trigger: 'blur' }],
  contact_mobile: [{ required: true, message: '请输入联系方式', trigger: 'blur' }],
  base_url: [
    {
      validator: (_rule, value: string, callback) => {
        const message = baseUrlIssues(value)
        callback(message ? new Error(message) : undefined)
      },
      trigger: 'blur',
    },
  ],
  wid: [{ required: true, message: '请输入商户 ID', trigger: 'blur' }],
  api_key: isEdit.value
    ? []
    : [
        { required: true, message: '请输入 ApiKey', trigger: 'blur' },
        { min: 8, message: 'ApiKey 至少 8 位', trigger: 'blur' },
      ],
}))

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    formRef.value?.clearValidate()

    const s = props.supplier
    if (s) {
      form.supplier_code = s.supplier_code
      form.supplier_name = s.supplier_name
      form.contact_mobile = s.contact_mobile
      form.adapter_key = s.adapter_key
      form.base_url = s.base_url
      form.wid = s.wid
      form.api_key = ''            // 编辑态不回填密钥，留空即不修改
      form.token_ttl_seconds = s.token_ttl_seconds
      form.token_cache_seconds = s.token_cache_seconds
      form.timeout_ms = s.timeout_ms
      form.retry_times = s.retry_times
      form.qps_limit = s.qps_limit
      form.status = s.status
      form.remark = s.remark ?? ''
    } else {
      form.supplier_code = ''
      form.supplier_name = ''
      form.contact_mobile = ''
      form.adapter_key = 'xiangdo_v2'
      form.base_url = ''
      form.wid = ''
      form.api_key = ''
      form.token_ttl_seconds = 3600
      form.token_cache_seconds = 3000
      form.timeout_ms = 10000
      form.retry_times = 2
      form.qps_limit = 20
      form.status = 1
      form.remark = ''
    }
  },
)

async function submit() {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  if (form.token_cache_seconds >= form.token_ttl_seconds) {
    ElMessage.error('本地缓存时长必须小于 Token 有效期')
    return
  }

  submitting.value = true
  try {
    if (isEdit.value && props.supplier) {
      await updateSupplier(props.supplier.id, {
        supplier_name: form.supplier_name,
        contact_mobile: form.contact_mobile,
        adapter_key: form.adapter_key,
        base_url: form.base_url,
        wid: form.wid,
        ...(form.api_key ? { api_key: form.api_key } : {}),
        token_ttl_seconds: form.token_ttl_seconds,
        token_cache_seconds: form.token_cache_seconds,
        timeout_ms: form.timeout_ms,
        retry_times: form.retry_times,
        qps_limit: form.qps_limit,
        status: form.status,
        remark: form.remark || null,
      })
      ElMessage.success('保存成功')
    } else {
      await createSupplier({
        supplier_code: form.supplier_code,
        supplier_name: form.supplier_name,
        contact_mobile: form.contact_mobile,
        adapter_key: form.adapter_key,
        base_url: form.base_url,
        wid: form.wid,
        api_key: form.api_key,
        token_ttl_seconds: form.token_ttl_seconds,
        token_cache_seconds: form.token_cache_seconds,
        timeout_ms: form.timeout_ms,
        retry_times: form.retry_times,
        qps_limit: form.qps_limit,
        status: form.status,
        remark: form.remark || null,
      })
      ElMessage.success('供应商创建成功')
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
    :title="isEdit ? '编辑供应商' : '新建供应商'"
    width="720px"
    :close-on-click-modal="false"
    destroy-on-close
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="120px">
      <el-divider content-position="left">基础信息</el-divider>

      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="供应商编码" prop="supplier_code">
            <el-input
              v-model="form.supplier_code"
              :disabled="isEdit"
              placeholder="如 XD / MOCK"
              maxlength="32"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="供应商名称" prop="supplier_name">
            <el-input v-model="form.supplier_name" placeholder="公司全称" maxlength="64" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="联系方式" prop="contact_mobile">
            <el-input v-model="form.contact_mobile" placeholder="手机或座机" maxlength="20" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="状态">
            <el-switch v-model="form.status" :active-value="1" :inactive-value="0" />
            <span class="text-sub" style="margin-left: 10px">停用后不参与报价与下单</span>
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="备注">
            <el-input v-model="form.remark" type="textarea" :rows="2" maxlength="255" show-word-limit />
          </el-form-item>
        </el-col>
      </el-row>

      <el-divider content-position="left">接口配置</el-divider>

      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="适配器">
            <el-select v-model="form.adapter_key" style="width: 100%">
              <el-option v-for="a in ADAPTERS" :key="a.value" :label="a.label" :value="a.value" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="商户 ID" prop="wid">
            <el-input v-model="form.wid" placeholder="X-Wid" maxlength="64" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="接口基址" prop="base_url">
            <el-input v-model="form.base_url" placeholder="https://api.example.com" maxlength="191" />
            <p class="text-sub form-tip">只允许 http(s)，不允许指向内网或本机地址</p>
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="ApiKey" prop="api_key">
            <el-input
              v-model="form.api_key"
              type="password"
              show-password
              :placeholder="isEdit ? `当前：${supplier?.api_key_masked ?? ''}，留空则不修改` : '至少 8 位'"
              maxlength="512"
            />
            <p v-if="isEdit" class="text-sub form-tip">留空表示保持原密钥不变</p>
          </el-form-item>
        </el-col>

        <el-col :span="8">
          <el-form-item label="Token 有效期">
            <el-input-number v-model="form.token_ttl_seconds" :min="60" :max="86400" :step="60" controls-position="right" style="width: 100%" />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="本地缓存">
            <el-input-number v-model="form.token_cache_seconds" :min="0" :max="86399" :step="60" controls-position="right" style="width: 100%" />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="超时(ms)">
            <el-input-number v-model="form.timeout_ms" :min="1000" :max="60000" :step="500" controls-position="right" style="width: 100%" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="重试次数">
            <el-input-number v-model="form.retry_times" :min="0" :max="5" controls-position="right" style="width: 100%" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="限流 QPS">
            <el-input-number v-model="form.qps_limit" :min="1" :max="1000" controls-position="right" style="width: 100%" />
          </el-form-item>
        </el-col>
      </el-row>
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

:deep(.el-divider__text) {
  color: var(--adm-text-sub);
  font-size: 13px;
}
</style>
