import { del, get, patch, post, put } from './request'
import type { PageData } from './types'

/** 供应商（与后端 supplier_out 一一对应） */
export interface SupplierItem {
  id: number
  supplier_code: string
  supplier_name: string
  contact_mobile: string
  adapter_key: string
  base_url: string
  wid: string
  api_key_masked: string
  token_ttl_seconds: number
  token_cache_seconds: number
  timeout_ms: number
  retry_times: number
  qps_limit: number
  status: number
  remark: string | null
  create_time: string | null
  update_time: string | null
}

export interface SupplierQuery {
  page?: number
  size?: number
  keyword?: string
  status?: number
}

export interface SupplierCreatePayload {
  supplier_code: string
  supplier_name: string
  contact_mobile: string
  adapter_key: string
  base_url: string
  wid: string
  api_key: string
  token_ttl_seconds?: number
  token_cache_seconds?: number
  timeout_ms?: number
  retry_times?: number
  qps_limit?: number
  status?: number
  remark?: string | null
}

export interface SupplierUpdatePayload {
  supplier_name?: string
  contact_mobile?: string
  adapter_key?: string
  base_url?: string
  wid?: string
  /** 留空表示不修改 */
  api_key?: string
  token_ttl_seconds?: number
  token_cache_seconds?: number
  timeout_ms?: number
  retry_times?: number
  qps_limit?: number
  status?: number
  remark?: string | null
}

/** 删除被引用时后端返回的明细 */
export interface SupplierRefs {
  refs: Record<string, number>
}

export function listSuppliers(params: SupplierQuery) {
  return get<PageData<SupplierItem>>('/admin/suppliers', params as Record<string, unknown>)
}

/** 下拉选项：只含引用必需的 4 个字段，不含联系方式与接口配置 */
export interface SupplierOption {
  id: number
  supplier_code: string
  supplier_name: string
  status: number
}

export function listSupplierOptions() {
  return get<{ list: SupplierOption[] }>('/admin/supplier-options', undefined, { silent: true })
}

export function createSupplier(data: SupplierCreatePayload) {
  return post<SupplierItem>('/admin/suppliers', data)
}

export function updateSupplier(id: number, data: SupplierUpdatePayload) {
  return put<SupplierItem>(`/admin/suppliers/${id}`, data)
}

export function changeSupplierStatus(id: number, status: number) {
  return patch<SupplierItem>(`/admin/suppliers/${id}/status`, { status })
}

export function deleteSupplier(id: number) {
  return del<null>(`/admin/suppliers/${id}`)
}

export function testSupplier(id: number) {
  return post<{ ok: boolean; message?: string }>(`/admin/suppliers/${id}/test`)
}
