import { get, post } from './request'
import type { PageData } from './types'

/** 渠道母酒店 id：每个供应商一行 */
export interface SupplierHotelRef {
  supplier_name: string
  supplier_hotel_id: string
}

/** 公共库列表项（字段与 PRD 4.1.1 一一对应） */
export interface HotelItem {
  id: number
  hotel_code: string
  hotel_name_cn: string
  hotel_name_en: string | null
  brand: string | null
  city_id: number | null
  city_name: string | null
  country_id: number | null
  country_name: string | null
  address: string | null
  address_en: string | null
  longitude: string | null
  latitude: string | null
  phone: string | null
  star_level: number | null
  hotel_type: number | null
  score: string | null
  min_price: string | null
  currency: string | null
  status: number
  data_source: number | null
  cover_image: string | null
  create_time: string | null
  supplier_hotels: SupplierHotelRef[]
}

export interface HotelQuery {
  page?: number
  size?: number
  hotel_id?: number | string
  hotel_name?: string
  region?: string
  status?: number | string
  supplier_id?: number | string
  supplier_hotel_id?: string
}

/** 同步入参：不传 supplier_ids 表示全部启用中的供应商 */
export interface HotelSyncPayload {
  supplier_ids?: number[]
}

export interface HotelSyncResult {
  queued: { supplier_id: number; supplier_name: string; task_ids: number[] }[]
  skipped: { supplier_id: number; supplier_name: string; reason: string }[]
}

export interface HotelSupplierOption {
  supplier_id: number
  supplier_name: string
  supplier_hotel_id: string
  status: number
  status_name: string
}

/** 逐日报价 */
export interface DailyQuote {
  date: string
  weekday: string
  supplier_price: string
  cost_price: string
  marked_up_price: string
  room_count: number
  flag: number
  sold_out: boolean
}

export interface QuotePlan {
  rate_plan_id: string
  rate_plan_name: string | null
  breakfast: number
  invoice_type: number
  nights: number
  supplier_price: string
  cost_price: string
  marked_up_price: string
  markup_amount: string
  cancel_policy: { from_time: string | null; amount: string | null }[]
  cancel_policy_text: string
  daily_prices: DailyQuote[]
}

export interface QuoteRoom {
  room_type_id: string
  room_type_name: string | null
  rate_plans: QuotePlan[]
}

export interface QuoteSupplierNode {
  supplier_id: number
  supplier_name: string
  supplier_hotel_id: string
  status: number
  currency: string
  markup?: { rule_id: number | null; type: number | null; type_name: string; value: string; display: string }
  rooms: QuoteRoom[]
  error: string | null
  room_count_total?: number
}

export interface HotelQuoteResult {
  hotel_id: number
  hotel_name: string
  city_name: string | null
  check_in: string
  check_out: string
  nights: number
  room_count: number
  adult_count: number
  child_count: number
  suppliers: QuoteSupplierNode[]
}

export interface QuoteQuery {
  check_in?: string
  check_out?: string
  room_count?: number
  adult_count?: number
  child_count?: number
  supplier_ids?: string
  room_type_id?: string
  room_type_name?: string
}

export function listHotels(params: HotelQuery) {
  return get<PageData<HotelItem>>('/admin/hotels', params as Record<string, unknown>)
}

/** 母酒店详情：直连报价页展示「母酒店：xxx」用 */
export function getHotelDetail(hotelId: number) {
  return get<{ hotel: HotelItem; supplier_hotel_id: string | null }>(`/admin/hotels/${hotelId}`)
}

export function syncHotels(data: HotelSyncPayload = {}) {
  return post<HotelSyncResult>('/admin/hotels/sync', data)
}

export function listHotelSuppliers(hotelId: number) {
  return get<{ list: HotelSupplierOption[] }>(`/admin/hotels/${hotelId}/suppliers`)
}

export function getHotelQuotes(hotelId: number, params: QuoteQuery) {
  return get<HotelQuoteResult>(`/admin/hotels/${hotelId}/quotes`, params as Record<string, unknown>)
}

/** 同步任务状态（复用供应商同步任务接口） */
export interface SyncTaskItem {
  id: number
  supplier_id: number
  task_type: number
  status: number
  success_count: number
  fail_count: number
}

export function getSyncTask(taskId: number) {
  return get<SyncTaskItem>(`/admin/sync-tasks/${taskId}`)
}

/** 公共库同步进度：归属 library:sync，轮询失败由调用方统一提示 */
export function getHotelSyncTask(taskId: number) {
  return get<SyncTaskItem>(`/admin/hotels/sync-tasks/${taskId}`, undefined, { silent: true })
}
