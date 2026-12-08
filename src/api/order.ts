import { del, get, post, put } from './request'
import type { PageData } from './types'

/** 列表行：PRD 4.2.2 的 8 列扁平化 */
export interface OrderListItem {
  id: number
  order_no: string
  create_time: string | null
  contact_name: string
  contact_mobile: string
  hotel_id: number
  hotel_name: string
  room_type_name: string | null
  check_in: string | null
  check_out: string | null
  night_count: number
  room_count: number
  invoice_type: number
  invoice_type_name: string
  sale_price: string
  cost_price: string
  sale_price_total: string
  cost_price_total: string
  profit: string
  profit_rate: string | null
  profit_rate_text: string
  distributor_id: number | null
  distributor_name: string | null
  distributor_order_id: string | null
  supplier_id: number
  supplier_name: string | null
  supplier_order_id: string | null
  confirm_no: string | null
  status: number
  status_key: string
  status_name: string
  latest_note: { id: number; content: string; operator_name: string; create_time: string | null } | null
  order_source: number
}

export interface OrderQuery {
  page?: number
  size?: number
  order_no?: string
  distributor_order_id?: string
  supplier_order_id?: string
  hotel_id?: number | string
  hotel_name?: string
  distributor_name?: string
  supplier_name?: string
  guest_name?: string
  status_list?: string
  invoice_type_list?: string
  create_time_start?: string
  create_time_end?: string
  check_in_start?: string
  check_in_end?: string
  check_out_start?: string
  check_out_end?: string
}

export interface StatusOption {
  value: string
  label: string
  status_ids: number[]
}

export interface FilterOptions {
  status: StatusOption[]
  invoice_type: { value: number; label: string }[]
}

export interface OrderGuest {
  room_index: number
  guest_type: number
  name: string
  age: number | null
}

export interface OrderExtraItem {
  id: number
  name: string
  sale_price: string
  cost_price: string
  remark: string | null
  update_time: string | null
}

export interface OrderFinance {
  currency?: string
  sale_price: string
  cost_price: string
  markup_amount: string
  sale_price_total: string
  cost_price_total: string
  profit: string
  profit_rate: string | null
  profit_rate_text: string
}

export interface OrderDetail {
  id: number
  order_no: string
  order_source: number
  booking: {
    order_no: string
    hotel: {
      supplier_hotel_id: string
      supplier_hotel_name: string | null
      hotel_id: number
      hotel_name: string
      country_name: string | null
      city_name: string | null
      address: string | null
      phone: string | null
    }
    contact_name: string
    contact_mobile: string
    create_time: string | null
    check_in: string | null
    check_out: string | null
    night_count: number
    room_count: number
    status: number
    status_key: string
    status_name: string
    confirm_no: string | null
    invoice_type: number
    invoice_type_name: string
  }
  guests: OrderGuest[]
  room_info: {
    supplier: { hotel_id: string; room_type_id: string; room_type_name: string | null; rate_plan_id: string }
    library: null
    library_unsupported_reason: string
  }
  key_info: { date: string; room_count: number; sale_price: string; cost_price: string; breakfast: number }[]
  distributor: {
    distributor_id: number | null
    distributor_name: string | null
    distributor_order_id: string | null
    contact_name: string | null
    contact_mobile: string | null
  }
  supplier: {
    supplier_id: number
    supplier_name: string | null
    supplier_order_id: string | null
    contact_name: string | null
    contact_mobile: string | null
    confirm_no: string | null
    cancel_policy: unknown
  }
  extras: OrderExtraItem[]
  finance: OrderFinance
}

export interface StatusLogItem {
  id: number
  operator_name: string
  create_time: string | null
  biz_type: number
  content: string
  from_status: number | null
  to_status: number
  source: number
  remark: string | null
}

export interface NoteItem {
  id: number
  content: string
  operator_name: string
  create_time: string | null
}

export function listOrders(params: OrderQuery) {
  return get<PageData<OrderListItem>>('/admin/orders', params as Record<string, unknown>)
}

export function getFilterOptions() {
  return get<FilterOptions>('/admin/orders/filter-options')
}

export function getOrderDetail(id: number) {
  return get<OrderDetail>(`/admin/orders/${id}`)
}

export function listStatusLogs(id: number, page: number, size: number) {
  return get<PageData<StatusLogItem>>(`/admin/orders/${id}/status-logs`, {
    page,
    size,
  } as Record<string, unknown>)
}

export function changeOrderStatus(
  id: number,
  payload: { to_status: number; remark?: string; expected_status?: number },
) {
  return put<{
    changed: boolean
    before_status: number
    after_status: number
    after_status_name: string
  }>(`/admin/orders/${id}/status`, payload)
}

export function refreshOrder(id: number) {
  return post<{
    changed: boolean
    before_status: number
    after_status: number
    after_status_name: string
    supplier_status: number | null
  }>(`/admin/orders/${id}/refresh`)
}

export function listNotes(id: number, page: number, size: number) {
  return get<PageData<NoteItem>>(`/admin/orders/${id}/notes`, { page, size } as Record<string, unknown>)
}

export function addNote(id: number, content: string) {
  return post<NoteItem>(`/admin/orders/${id}/notes`, { content })
}

export interface ExtraPayload {
  name: string
  sale_price: string
  cost_price: string
  remark?: string | null
}

export function listExtras(id: number) {
  return get<{ list: OrderExtraItem[]; finance: OrderFinance }>(`/admin/orders/${id}/extras`)
}

export function addExtra(id: number, payload: ExtraPayload) {
  return post<{ list: OrderExtraItem[]; finance: OrderFinance }>(`/admin/orders/${id}/extras`, payload)
}

export function updateExtra(id: number, extraId: number, payload: ExtraPayload) {
  return put<{ list: OrderExtraItem[]; finance: OrderFinance }>(
    `/admin/orders/${id}/extras/${extraId}`,
    payload,
  )
}

export function deleteExtra(id: number, extraId: number) {
  return del<{ list: OrderExtraItem[]; finance: OrderFinance }>(`/admin/orders/${id}/extras/${extraId}`)
}
