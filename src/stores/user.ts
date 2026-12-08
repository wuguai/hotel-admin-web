import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { getMe } from '@/api/auth'
import { TOKEN_KEY, USER_NAME_KEY } from '@/api/request'
import type { LoginResult, MenuNode, Profile } from '@/api/types'

export const useUserStore = defineStore('user', () => {
  const token = ref(localStorage.getItem(TOKEN_KEY) || '')
  const profile = ref<Profile | null>(null)
  const menus = ref<MenuNode[]>([])
  const perms = ref<string[]>([])

  const name = computed(() => profile.value?.user_name || localStorage.getItem(USER_NAME_KEY) || '')
  const menuKeys = computed(() => menus.value.map((m) => m.key))

  /** 登录成功后写入令牌与菜单 */
  function setLogin(result: LoginResult) {
    token.value = result.access_token
    profile.value = result.profile
    menus.value = result.menus
    perms.value = result.perms
    localStorage.setItem(TOKEN_KEY, result.access_token)
    localStorage.setItem(USER_NAME_KEY, result.profile.user_name)
  }

  /** 刷新页面后恢复档案、菜单与权限点 */
  async function loadMe() {
    const me = await getMe()
    profile.value = me.profile
    menus.value = me.menus
    perms.value = me.perms
    localStorage.setItem(USER_NAME_KEY, me.profile.user_name)
  }

  /** 按钮级权限判断（未加载完成时一律返回 false，避免误显） */
  function hasPerm(key: string): boolean {
    return perms.value.includes(key)
  }

  function logout() {
    token.value = ''
    profile.value = null
    menus.value = []
    perms.value = []
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_NAME_KEY)
  }

  return { token, profile, menus, perms, name, menuKeys, setLogin, loadMe, hasPerm, logout }
})
