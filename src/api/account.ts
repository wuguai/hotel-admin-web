import { del, get, patch, post, put } from './request'
import type { PageData } from './types'

/** 账号列表项（与后端 AccountOut 一一对应） */
export interface AccountItem {
  id: number
  user_no: string
  user_name: string
  account: string
  password_masked: string
  phone: string | null
  status: number
  locked: number
  builtin: number
  remark: string | null
  role_ids: number[]
  role_keys: string[]
  role_names: string[]
  menu_keys: string[]
  menu_names: string[]
  create_time: string | null
  last_login_at: string | null
}

/** 「菜单功能」勾选项（一个菜单角色一项） */
export interface MenuRoleOption {
  role_id: number
  role_key: string
  role_name: string
  menu_keys: string[]
  menu_names: string[]
}

export interface AccountQuery {
  page?: number
  size?: number
  keyword?: string
  status?: number
  role_id?: number
}

export interface AccountCreatePayload {
  user_name: string
  account: string
  password: string
  phone?: string | null
  role_ids: number[]
  status?: number
  remark?: string | null
}

export interface AccountUpdatePayload {
  user_name?: string
  phone?: string | null
  role_ids?: number[]
  status?: number
  remark?: string | null
}

export function listAccounts(params: AccountQuery) {
  return get<PageData<AccountItem>>('/admin/users', params as Record<string, unknown>)
}

export function getAccount(userNo: string) {
  return get<AccountItem>(`/admin/users/${userNo}`)
}

export function createAccount(data: AccountCreatePayload) {
  return post<AccountItem>('/admin/users', data)
}

export function updateAccount(userNo: string, data: AccountUpdatePayload) {
  return put<AccountItem>(`/admin/users/${userNo}`, data)
}

/** 只改菜单角色（全量覆盖） */
export function assignRoles(userNo: string, roleIds: number[]) {
  return put<AccountItem>(`/admin/users/${userNo}/roles`, { role_ids: roleIds })
}

/** 重置密码：password 留空则由后端生成随机强密码；明文仅在响应里出现一次 */
export function resetPassword(userNo: string, password?: string) {
  return put<{ user_no: string; password: string }>(
    `/admin/users/${userNo}/password`,
    password ? { password } : {},
  )
}

export function changeAccountStatus(userNo: string, status: number) {
  return patch<AccountItem>(`/admin/users/${userNo}/status`, { status })
}

export function deleteAccount(userNo: string) {
  return del<null>(`/admin/users/${userNo}`)
}

export function listMenuRoleOptions() {
  return get<MenuRoleOption[]>('/admin/roles/menu-options')
}
