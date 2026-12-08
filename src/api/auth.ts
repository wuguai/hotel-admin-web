import { get, post } from './request'
import type { LoginResult, MeResult } from './types'

/** 登录：后台复用同一套账号体系，暂不加图形验证码 */
export function login(account: string, password: string) {
  return post<LoginResult>('/auth/login', { account, password })
}

/** 当前用户档案 + 菜单 + 权限点 */
export function getMe() {
  return get<MeResult>('/auth/me')
}
