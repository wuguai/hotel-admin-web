<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'

import { resetPassword, type AccountItem } from '@/api/account'
import { passwordIssues } from '@/utils/validate'

const props = defineProps<{
  modelValue: boolean
  account: AccountItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const inputPwd = ref('')
const plain = ref('')
const submitting = ref(false)
/** input = 填密码；result = 展示一次性明文 */
const step = ref<'input' | 'result'>('input')

watch(
  () => props.modelValue,
  (open) => {
    if (!open) {
      // 关闭即清空：明文不在页面上多留一秒
      inputPwd.value = ''
      plain.value = ''
      step.value = 'input'
      return
    }
    step.value = 'input'
  },
)

async function submit() {
  if (!props.account) return
  if (inputPwd.value) {
    const reasons = passwordIssues(inputPwd.value)
    if (reasons.length) {
      ElMessage.error(`密码需${reasons.join('、')}`)
      return
    }
  }

  submitting.value = true
  try {
    const result = await resetPassword(props.account.user_no, inputPwd.value || undefined)
    plain.value = result.password
    step.value = 'result'
  } finally {
    submitting.value = false
  }
}

async function copyPlain() {
  try {
    await navigator.clipboard.writeText(plain.value)
    ElMessage.success('已复制到剪贴板')
  } catch {
    ElMessage.warning('复制失败，请手动选中复制')
  }
}

function close() {
  visible.value = false
}
</script>

<template>
  <el-dialog v-model="visible" title="重置密码" width="480px" :close-on-click-modal="false">
    <template v-if="step === 'input'">
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="重置后该账号的全部登录会话立即失效，且首次登录会被强制改密。"
      />
      <el-form label-width="80px" style="margin-top: 16px">
        <el-form-item label="账号">
          <span>{{ account?.user_name }}（{{ account?.account }}）</span>
        </el-form-item>
        <el-form-item label="新密码">
          <el-input
            v-model="inputPwd"
            type="password"
            show-password
            placeholder="留空则自动生成随机强密码"
          />
          <p class="text-sub" style="margin: 4px 0 0">
            自定义时需至少 10 位，含大小写字母、数字、特殊字符
          </p>
        </el-form-item>
      </el-form>
    </template>

    <template v-else>
      <el-alert
        type="success"
        :closable="false"
        show-icon
        title="密码已重置，请立即复制并一次性告知用户。"
      />
      <p class="text-sub" style="margin: 12px 0 6px">
        该密码只在此处显示一次，关闭后无法再查看。
      </p>
      <div class="pwd-box">
        <code class="pwd-box__text">{{ plain }}</code>
        <el-button type="primary" plain size="small" @click="copyPlain">复制</el-button>
      </div>
    </template>

    <template #footer>
      <template v-if="step === 'input'">
        <el-button @click="close">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">确定重置</el-button>
      </template>
      <el-button v-else type="primary" @click="close">我已保存，关闭</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.pwd-box {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  background: var(--adm-bg);
  border: 1px solid var(--adm-border);
  border-radius: 6px;
}

.pwd-box__text {
  flex: 1;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 15px;
  letter-spacing: 0.5px;
  word-break: break-all;
  user-select: all;
}
</style>
