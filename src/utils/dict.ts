/** 前端字典：枚举值 → 展示文案 / 标签色。与后端 schema 保持一致。 */

export interface DictItem {
  value: number
  label: string
  /** Element Plus el-tag 的 type：primary / success / info / warning / danger */
  tag?: 'primary' | 'success' | 'info' | 'warning' | 'danger'
}

/** 分销商结算方式（PRD 4.3） */
export const SETTLE_TYPES: DictItem[] = [
  { value: 1, label: '充值', tag: 'primary' },
  { value: 2, label: '月结', tag: 'warning' },
  { value: 3, label: '周结', tag: 'success' },
  { value: 4, label: '半月结', tag: 'info' },
]

/** 通用启停状态 */
export const ENABLE_STATUS: DictItem[] = [
  { value: 1, label: '启用', tag: 'success' },
  { value: 0, label: '停用', tag: 'info' },
]

export function labelOf(dict: DictItem[], value: number | null | undefined): string {
  if (value === null || value === undefined) return '-'
  return dict.find((d) => d.value === value)?.label ?? '-'
}

export function tagOf(dict: DictItem[], value: number | null | undefined): DictItem['tag'] {
  if (value === null || value === undefined) return 'info'
  return dict.find((d) => d.value === value)?.tag ?? 'info'
}

/** 母酒店状态（PRD 4.1.1 只定义上架/下架，系统另有"待补充资料"） */
export const HOTEL_STATUS: DictItem[] = [
  { value: 1, label: '上架', tag: 'success' },
  { value: 0, label: '下架', tag: 'info' },
  { value: 2, label: '待补充资料', tag: 'warning' },
]

/** 价格计划的早餐数展示 */
export function breakfastText(count: number | null | undefined): string {
  if (!count || count <= 0) return '无早'
  return count >= 2 ? '双早' : '单早'
}

/** 订单展示态（PRD 5 态，按后端 status_key 映射） */
export const ORDER_STATUS: { key: string; label: string; tag: DictItem['tag'] }[] = [
  { key: 'waiting_confirm', label: '房间待确认', tag: 'warning' },
  { key: 'confirmed', label: '确认有房', tag: 'success' },
  { key: 'no_room', label: '确认无房', tag: 'danger' },
  { key: 'offline_cs', label: '线下客服处理中', tag: 'primary' },
  { key: 'cancelled', label: '订单取消', tag: 'info' },
]

export function orderStatusTag(key: string): DictItem['tag'] {
  return ORDER_STATUS.find((s) => s.key === key)?.tag ?? 'info'
}
