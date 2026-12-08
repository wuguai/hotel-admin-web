<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import AdminLayout from '@/layouts/AdminLayout.vue'

const route = useRoute()
const isBlank = computed(() => Boolean(route.meta.blank))
</script>

<template>
  <router-view v-if="isBlank" />
  <AdminLayout v-else>
    <router-view />
  </AdminLayout>
</template>
