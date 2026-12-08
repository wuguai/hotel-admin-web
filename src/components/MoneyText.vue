<script setup lang="ts">
import { computed } from 'vue'

import { formatMoney } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    value: string | number | null | undefined
    /** 为真时正数显示为红色（少见，用于"余额充足"类场景可置 false） */
    signed?: boolean
  }>(),
  { signed: false },
)

const text = computed(() => formatMoney(props.value))
</script>

<template>
  <span class="money-text">{{ text }}</span>
</template>

<style scoped>
.money-text {
  font-variant-numeric: tabular-nums;
}
</style>
