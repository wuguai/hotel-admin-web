/**
 * 金额格式化：千分位 + 2 位小数。
 *
 * 后端一律返回字符串（避免 JS 精度丢失），前端只做展示格式化。
 * 入参非法时返回 "0.00"，不抛错，避免表格渲染中断。
 */
export function formatMoney(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '0.00'

  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num)) return '0.00'

  return num.toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

/** 日期时间展示：2026-12-03 08:30 */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '-'
  // 后端返回 "2026-12-03T08:30:00"，去掉 T 与秒
  return value.replace('T', ' ').slice(0, 16)
}

/** 长数字（如 17 位主体 ID）按原样展示，禁转 Number，避免精度丢失 */
export function formatCode(value: string | null | undefined): string {
  return value ? String(value) : '-'
}
