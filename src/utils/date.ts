/**
 * 日期工具：统一按**本地时区**的 `YYYY-MM-DD` 字符串操作。
 *
 * 不用 `toISOString().slice(0,10)`：北京时间 00:00–08:00 会被算成前一天，
 * 日期选择器的「今天」会漂移。日期比较直接用字符串字典序，ISO 格式下等价于时间序。
 */

/** Date → 本地 `YYYY-MM-DD` */
export function toDateStr(d: Date): string {
  const y = d.getFullYear()
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 系统当天 */
export function todayStr(): string {
  return toDateStr(new Date())
}

/** 在 `YYYY-MM-DD` 上加天数（自动处理跨月/跨年/闰年） */
export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return toDateStr(new Date(y, m - 1, d + days))
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/**
 * 入住/离店日期校验。
 *
 * 规则：入住不得早于今天；离店必须晚于入住。
 * @param today 可注入，便于测试与跨零点场景
 * @returns 错误文案；`null` 表示通过
 */
export function validateStayDates(
  checkIn: string,
  checkOut: string,
  today: string = todayStr(),
): string | null {
  if (!checkIn) return '请选择入住日期'
  if (!DATE_RE.test(checkIn)) return '入住日期格式不正确'
  if (checkIn < today) return `入住日期不能早于今天（${today}）`

  if (!checkOut) return '请选择离店日期'
  if (!DATE_RE.test(checkOut)) return '离店日期格式不正确'
  if (checkOut <= checkIn) {
    return `离店日期必须晚于入住日期（最早 ${addDays(checkIn, 1)}）`
  }
  return null
}
