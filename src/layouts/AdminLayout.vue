<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import {
  Collection,
  Document,
  OfficeBuilding,
  Setting,
  User,
  Fold,
  Expand,
  SwitchButton,
} from '@element-plus/icons-vue'

import { useAppStore } from '@/stores/app'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const userStore = useUserStore()

/** 菜单 key → 图标（后端 icon 字段暂为空，前端按 key 兜底） */
const ICONS: Record<string, unknown> = {
  'library.list': Collection,
  'order.list': Document,
  'supplier.list': OfficeBuilding,
  'distributor.list': User,
  'account.list': Setting,
}

const pageTitle = computed(() => (route.meta.title as string) || '管理后台')
/** 子页面（如直连报价）挂在所属菜单下，侧边栏仍高亮父菜单 */
const parentTitle = computed(() => (route.meta.parentTitle as string) || '')
const activePath = computed(() => (route.meta.menuPath as string) || route.path)

onMounted(async () => {
  // 刷新后菜单与权限点需要重新拉取，否则侧边栏为空
  if (!userStore.profile) {
    try {
      await userStore.loadMe()
    } catch {
      // 401 已由拦截器跳转，这里无需额外处理
    }
  }
})

function go(path: string | null | undefined) {
  if (path && path !== route.path) router.push(path)
}

async function onLogout() {
  await ElMessageBox.confirm('确认退出登录？', '提示', { type: 'warning' })
  userStore.logout()
  router.push({ name: 'login' })
}
</script>

<template>
  <div class="adm-layout">
    <aside class="adm-aside" :class="{ 'is-collapsed': appStore.collapsed }">
      <div class="adm-logo">
        <span class="adm-logo__mark">H</span>
        <span v-show="!appStore.collapsed" class="adm-logo__text">酒店分销后台</span>
      </div>

      <nav class="adm-menu">
        <button
          v-for="menu in userStore.menus"
          :key="menu.key"
          class="adm-menu__item"
          :class="{ 'is-active': activePath === menu.route_path }"
          type="button"
          @click="go(menu.route_path)"
        >
          <el-icon class="adm-menu__icon">
            <component :is="ICONS[menu.key] || Document" />
          </el-icon>
          <span v-show="!appStore.collapsed">{{ menu.name }}</span>
        </button>

        <p v-if="!userStore.menus.length" class="adm-menu__empty">
          暂无可用菜单
        </p>
      </nav>
    </aside>

    <div class="adm-main">
      <header class="adm-header">
        <div class="adm-header__left">
          <button class="adm-icon-btn" type="button" @click="appStore.toggleSidebar()">
            <el-icon>
              <component :is="appStore.collapsed ? Expand : Fold" />
            </el-icon>
          </button>
          <h1 class="adm-header__title">
            <template v-if="parentTitle">
              <span class="adm-header__crumb">{{ parentTitle }}</span>
              <span class="adm-header__sep">/</span>
            </template>
            <span>{{ pageTitle }}</span>
          </h1>
        </div>

        <div class="adm-header__right">
          <span class="adm-header__user">{{ userStore.name || '未登录' }}</span>
          <el-dropdown trigger="click" @command="onLogout">
            <button class="adm-icon-btn" type="button">
              <el-icon><SwitchButton /></el-icon>
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <main class="adm-content">
        <slot />
      </main>
    </div>
  </div>
</template>

<style scoped lang="scss">
.adm-layout {
  display: flex;
  height: 100%;
}

.adm-aside {
  width: 208px;
  flex: 0 0 208px;
  background: var(--adm-navy);
  color: #c9d3e1;
  display: flex;
  flex-direction: column;
  transition: width 0.16s ease;

  &.is-collapsed {
    width: 64px;
    flex-basis: 64px;
  }
}

.adm-logo {
  height: 56px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);

  &__mark {
    width: 26px;
    height: 26px;
    flex: 0 0 26px;
    border-radius: 6px;
    background: var(--adm-blue);
    color: #fff;
    font-weight: 600;
    display: grid;
    place-items: center;
  }

  &__text {
    font-size: 14px;
    font-weight: 600;
    color: #fff;
    white-space: nowrap;
  }
}

.adm-menu {
  padding: 12px 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;

  &__item {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 10px 12px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: inherit;
    font-size: 14px;
    cursor: pointer;
    text-align: left;
    white-space: nowrap;

    &:hover {
      background: var(--adm-navy-soft);
    }

    &.is-active {
      background: var(--adm-blue);
      color: #fff;
    }
  }

  &__icon {
    font-size: 16px;
    flex: 0 0 16px;
  }

  &__empty {
    color: #7d8aa0;
    font-size: 12px;
    padding: 8px 12px;
  }
}

.adm-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.adm-header {
  height: 56px;
  flex: 0 0 56px;
  background: var(--adm-white);
  border-bottom: 1px solid var(--adm-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;

  &__left,
  &__right {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  &__title {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
  }

  &__crumb {
    color: var(--adm-text-sub);
    font-weight: 400;
  }

  &__sep {
    margin: 0 6px;
    color: var(--adm-text-sub);
    font-weight: 400;
  }

  &__user {
    color: var(--adm-text-sub);
    font-size: 13px;
  }
}

.adm-icon-btn {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--adm-text-sub);
  cursor: pointer;

  &:hover {
    background: var(--adm-bg);
    color: var(--adm-text);
  }
}

.adm-content {
  flex: 1;
  overflow: auto;
}
</style>
