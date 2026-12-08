<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'

import { addExtra, updateExtra } from '@/api/order'
import type { OrderExtraItem } from '@/api/order'

const props = defineProps<{
  modelValue: boolean
  orderId: number
  /** 传了就是编辑，否则新增 */
  extra: OrderExtraItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
})

const form = reactive({ name: '', sale_price: '', cost_price: '', remark: '' })
const errors = reactive({ name: '', sale_price: '', cost_price: '', remark: '' })
const submitting = ref(false)

const isEdit = computed(() => props.extra !== null)

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    Object.assign(form, {
      name: props.extra?.name ?? '',
      sale_price: props.extra?.sale_price ?? '',
      cost_price: props.extra?.cost_price ?? '',
      remark: props.extra?.remark ?? '',
    })
    Object.assign(errors, { name: '', sale_price: '', cost_price: '', remark: '' })
  },
)

/** 金额：最多两位小数，**允许负数**（PRD 用 -10 做冲减） */
function moneyIssue(value: string): string {
  const text = (value ?? '').trim()
  if (!text) return '请输入金额'
  if (!/^-?\d{1,8}(\.\d{1,2})?$/.test(text)) return '最多 8 位整数 + 2 位小数，可为负'
  return ''
}

function validate(): boolean {
  errors.name = form.name.trim() ? (form.name.trim().length > 15 ? '名称最多 15 个字符' : '') : '请输入名称'
  errors.sale_price = moneyIssue(form.sale_price)
  errors.cost_price = moneyIssue(form.cost_price)
  errors.remark = form.remark.length > 15 ? '备注最多 15 个字符' : ''
  return !errors.name && !errors.sale_price && !errors.cost_price && !errors.remark
}

async function submit() {
  if (!validate()) return
  submitting.value = true
  try {
    const payload = {
      name: form.name.trim(),
      sale_price: form.sale_price.trim(),
      cost_price: form.cost_price.trim(),
      remark: form.remark.trim() || null,
    }
    if (isEdit.value && props.extra) {
      await updateExtra(props.orderId, props.extra.id, payload)
      ElMessage.success('附加品已更新')
    } else {
      await addExtra(props.orderId, payload)
      ElMessage.success('附加品已添加')
    }
    emit('saved')
    visible.value = false
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="isEdit ? '编辑附加品' : '添加附加品'"
    width="460px"
    destroy-on-close
  >
    <el-form label-width="72px">
      <el-form-item label="名称" :error="errors.name">
        <el-input v-model="form.name" maxlength="15" show-word-limit placeholder="15 字以内" />
      </el-form-item>
      <el-form-item label="销售价" :error="errors.sale_price">
        <el-input v-model="form.sale_price" placeholder="可为负，如 -10.00" />
      </el-form-item>
      <el-form-item label="成本价" :error="errors.cost_price">
        <el-input v-model="form.cost_price" placeholder="如 10.00" />
      </el-form-item>
      <el-form-item label="备注" :error="errors.remark">
        <el-input v-model="form.remark" maxlength="15" show-word-limit placeholder="15 字以内（选填）" />
      </el-form-item>
    </el-form>

    <el-alert
      type="warning"
      :closable="false"
      show-icon
      title="保存后立即重算订单金额"
      description="销售金额与成本 = 订单基础金额 + 全部附加品合计，本次操作会写进订单日志。"
    />

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submit">保存</el-button>
    </template>
  </el-dialog>
</template>
