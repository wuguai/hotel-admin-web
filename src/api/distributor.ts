import { del, get, post, put } from './request'
import type { PageData } from './types'

/** 分销商列表项（金额一律字符串，保 2 位小数） */
export interface DistributorItem {
  id: number
  distributor_code: string
  distributor_name: string
  contact_name: string | null
  contact_mobile: string
  settle_type: number
  settle_type_name: string
  credit_enabled: boolean
  credit_enabled_name: string
  settle_day: number | null
  balance: string
  credit_limit: string
  credit_used: string
  credit_available: string
  currency: string
  version: number
  status: number
  remark: string | null
  create_time: string | null
  update_time: string | null
}

/** 额度明细，字段与 PRD 五列一一对应 */
export interface QuotaLogItem {
  id: number
  quota_type: number
  before_value: string
  after_value: string
  remark: string
  operator_id: number
  operator_name: string
  create_time: string | null
}

export interface DistributorQuery {
  page?: number
  size?: number
  distributor_code?: string
  distributor_name?: string
}

export interface DistributorCreatePayload {
  distributor_name: string
  contact_name?: string | null
  contact_mobile: string
  settle_type?: number
  quota?: string
  remark?: string | null
}

/** 余额变更：**target_balance 是调整后的目标值**，不是增量 */
export interface BalanceChangePayload {
  target_balance: string
  remark: string
}

export interface DistributorUpdatePayload {
  contact_name?: string | null
  contact_mobile?: string | null
  remark?: string | null
  version: number
  balance_change?: BalanceChangePayload
}

export function listDistributors(params: DistributorQuery) {
  return get<PageData<DistributorItem>>('/admin/distributors', params as Record<string, unknown>)
}

export function getDistributor(id: number) {
  return get<DistributorItem>(`/admin/distributors/${id}`)
}

export function createDistributor(data: DistributorCreatePayload) {
  return post<{ id: number; distributor_code: string }>('/admin/distributors', data)
}

export function updateDistributor(id: number, data: DistributorUpdatePayload) {
  return put<DistributorItem>(`/admin/distributors/${id}`, data)
}

export function listQuotaLogs(id: number, page: number, size: number) {
  return get<PageData<QuotaLogItem>>(
    `/admin/distributors/${id}/quota-logs`,
    { page, size } as Record<string, unknown>,
  )
}

export function deleteDistributor(id: number) {
  return del<null>(`/admin/distributors/${id}`)
}
