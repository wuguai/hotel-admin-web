<script setup lang="ts">
withDefaults(
  defineProps<{
    total: number
    pageNo: number
    pageSize: number
    loading?: boolean
    emptyText?: string
  }>(),
  { loading: false, emptyText: '暂无数据' },
)

const emit = defineEmits<{
  (e: 'update:pageNo', value: number): void
  (e: 'update:pageSize', value: number): void
}>()

function onPage(value: number) {
  emit('update:pageNo', value)
}

function onSize(value: number) {
  emit('update:pageSize', value)
  emit('update:pageNo', 1)
}
</script>

<template>
  <div v-loading="loading" class="data-table">
    <slot />

    <div class="data-table__footer">
      <span class="data-table__total">共 {{ total }} 条</span>
      <el-pagination
        background
        layout="sizes, prev, pager, next, jumper"
        :current-page="pageNo"
        :page-size="pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="total"
        @update:current-page="onPage"
        @update:page-size="onSize"
      />
    </div>

    <el-empty v-if="!loading && total === 0" :description="emptyText" :image-size="72" />
  </div>
</template>

<style scoped>
.data-table__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
}

.data-table__total {
  color: var(--adm-text-sub);
  font-size: 13px;
}
</style>
