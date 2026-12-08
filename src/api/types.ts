/** 后端统一响应：{ code, message, data, trace_id }，code=0 表示成功 */
export interface ApiResp<T> {
  code: number
  message: string
  data: T
  trace_id?: string
}

/** 分页响应体 */
export interface PageData<T> {
  total: number
  pageNo: number
  pageSize: number
  list: T[]
}

/** 鉴权相关（字段名与后端一致，snake_case） */
export interface RoleBrief {
  role_key: string
  role_name: string
}

export interface Profile {
  user_id: number
  user_no: string
  user_name: string
  account: string
  phone?: string | null
  email?: string | null
  dept_name?: string | null
  roles: RoleBrief[]
  data_scope: string
  perm_ver: number
  pwd_update_flag: number
  last_login_at?: string | null
}

/** 侧边栏菜单节点（登录 / me 接口返回） */
export interface MenuNode {
  key: string
  name: string
  type: number
  route_path?: string | null
  icon?: string | null
  children: MenuNode[]
}

export interface LoginResult {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
  profile: Profile
  menus: MenuNode[]
  perms: string[]
}

export interface MeResult {
  profile: Profile
  menus: MenuNode[]
  perms: string[]
}
