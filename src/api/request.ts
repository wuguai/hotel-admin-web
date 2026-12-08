import axios from 'axios'
import { ElMessage } from 'element-plus'

import type { ApiResp } from './types'

declare module 'axios' {
  export interface AxiosRequestConfig {
    /** 轮询类请求置 true：失败不弹全局提示，由调用方统一提示一次 */
    silent?: boolean
  }
}

/** 与 pc-web 的 pc_token 隔离，两个端可同时登录 */
export const TOKEN_KEY = 'admin_token'
export const USER_NAME_KEY = 'admin_user_name'

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api/v1',
  timeout: 15000,
})

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

http.interceptors.response.use(
  (res) => res,
  (err) => {
    const body = err.response?.data as ApiResp<unknown> | undefined

    if (err.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_NAME_KEY)
      if (!location.pathname.startsWith('/login')) {
        const back = encodeURIComponent(location.pathname + location.search)
        location.href = `/login?redirect=${back}`
      }
      return Promise.reject(err)
    }

    if (!err.config?.silent) {
      ElMessage.error(body?.message || '网络异常，请稍后重试')
    }
    return Promise.reject(err)
  },
)

/** 业务错误：带上 code 与 data，便于调用方按需展示细节（如删除被引用时的明细） */
export class ApiError extends Error {
  code: number
  data: unknown

  constructor(message: string, code: number, data: unknown) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.data = data
  }
}

function unwrap<T>(body: ApiResp<T>): T {
  if (body.code !== 0) {
    ElMessage.error(body.message || '请求失败')
    throw new ApiError(body.message || '请求失败', body.code, body.data)
  }
  return body.data
}

export async function get<T>(
  url: string,
  params?: Record<string, unknown>,
  options?: { silent?: boolean },
): Promise<T> {
  const res = await http.get<ApiResp<T>>(url, { params, ...options })
  return unwrap(res.data)
}

export async function post<T>(url: string, data?: unknown): Promise<T> {
  const res = await http.post<ApiResp<T>>(url, data)
  return unwrap(res.data)
}

export async function put<T>(url: string, data?: unknown): Promise<T> {
  const res = await http.put<ApiResp<T>>(url, data)
  return unwrap(res.data)
}

export async function patch<T>(url: string, data?: unknown): Promise<T> {
  const res = await http.patch<ApiResp<T>>(url, data)
  return unwrap(res.data)
}

export async function del<T>(url: string): Promise<T> {
  const res = await http.delete<ApiResp<T>>(url)
  return unwrap(res.data)
}
