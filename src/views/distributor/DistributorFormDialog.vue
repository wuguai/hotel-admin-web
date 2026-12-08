<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

import { createDistributor } from '@/api/distributor'
import { SETTLE_TYPES } from '@/utils/dict'

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const formRef = ref<FormInstance>()
const submitting = ref(false)

const form = reactive({
  distributor_name: '',
  contact_name: '',
  contact_mobile: '',
  settle_type: 1,
  quota: '0.00',
  remark: '',
})

const rules: FormRules = {
  distributor_name: [
    { required: true, message: '请输入公司全称', trigger: 'blur' },
    { max: 191, message: '名称不超过 191 字', trigger: 'blur' },
  ],
  contact_mobile: [{ required: true, message: '请输入联系电话', trigger: 'blur' }],
  quota: [
    {
      validator: (_rule, value: string, callback) => {
        const text = String(value ?? '').trim()
        if (!text || !/^\d+(\.\d{1,2})?$/.test(text)) {
          return callback(new Error('请输入合法金额（最多 2 位小数）'))
        }
        callback()
      },
      trigger: 'blur',
    },
  ],
}

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    formRef.value?.clearValidate()
    form.distributor_name = ''
    form.contact_name = ''
    form.contact_mobile = ''
    form.settle_type = 1
    form.quota = '0.00'
    form.remark = ''
  },
)

async function submit() {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    await createDistributor({
      distributor_name: form.distributor_name.trim(),
      contact_name: form.contact_name.trim() || null,
      contact_mobile: form.contact_mobile.trim(),
      settle_type: form.settle_type,
      quota: form.quota,
      remark: form.remark.trim() || null,
    })
    ElMessage.success('分销商创建成功')
    visible.value = false
    emit('saved')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-dialog v-model="visible" title="新建分销商" width="560px" :close-on-click-modal="false">
    <el-form ref="formRef" :model="form" :rules="rules" label-width="110px">
      <el-form-item label="公司全称" prop="distributor_name">
        <el-input v-model="form.distributor_name" placeholder="如 深圳顺景国际旅行社有限公司" maxlength="191" />
      </el-form-item>

      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="联系人">
            <el-input v-model="form.contact_name" placeholder="选填" maxlength="64" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="联系电话" prop="contact_mobile">
            <el-input v-model="form.contact_mobile" placeholder="手机或座机" maxlength="20" />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="结算方式">
            <el-select v-model="form.settle_type" style="width: 100%">
              <el-option v-for="t in SETTLE_TYPES" :key="t.value" :label="t.label" :value="t.value" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="初始充值余额">
            <el-input v-model="form.quota" placeholder="0.00" />
            <p class="text-sub form-tip">第一期只有充值额度，该值即开通余额</p>
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="2" maxlength="255" show-word-limit />
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submit">确定</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.form-tip {
  margin: 4px 0 0;
  line-height: 1.4;
}
</style>
