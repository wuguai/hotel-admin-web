<script setup lang="ts">
defineProps<{
  title: string
  subtitle?: string
}>()
</script>

<template>
  <div class="page-header">
    <div class="page-header__text">
      <h2 class="page-header__title">{{ title }}</h2>
      <p v-if="subtitle" class="page-header__subtitle">{{ subtitle }}</p>
    </div>
    <div class="page-header__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.page-header__title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.page-header__subtitle {
  margin: 4px 0 0;
  color: var(--adm-text-sub);
  font-size: 13px;
}

.page-header__actions {
  display: flex;
  gap: 8px;
  flex: 0 0 auto;
}
</style>
