import { describe, expect, it } from 'vitest'

import { addDays, toDateStr, todayStr, validateStayDates } from '@/utils/date'

describe('toDateStr / todayStr', () => {
  it('按本地时区补零，不受 UTC 偏移影响', () => {
    expect(toDateStr(new Date(2026, 11, 8))).toBe('2026-12-08')
    expect(toDateStr(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01')
  })

  it('todayStr 为 10 位 ISO 日期', () => {
    expect(todayStr()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('addDays', () => {
  it('跨月', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
  })

  it('跨年', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
  })

  it('闰年 2 月', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
  })
})

describe('validateStayDates', () => {
  const TODAY = '2026-12-08'

  it('入住不得早于今天', () => {
    expect(validateStayDates('2026-12-07', '2026-12-09', TODAY)).toBe(
      '入住日期不能早于今天（2026-12-08）',
    )
  })

  it('入住等于今天合法', () => {
    expect(validateStayDates('2026-12-08', '2026-12-09', TODAY)).toBeNull()
  })

  it('离店必须晚于入住（同日、倒序都拒绝）', () => {
    expect(validateStayDates('2026-12-10', '2026-12-10', TODAY)).toBe(
      '离店日期必须晚于入住日期（最早 2026-12-11）',
    )
    expect(validateStayDates('2026-12-10', '2026-12-09', TODAY)).toBe(
      '离店日期必须晚于入住日期（最早 2026-12-11）',
    )
  })

  it('跨月边界也按日期序比较', () => {
    expect(validateStayDates('2027-01-31', '2027-02-01', TODAY)).toBeNull()
  })

  it('空值与格式错误给出明确提示', () => {
    expect(validateStayDates('', '2026-12-09', TODAY)).toBe('请选择入住日期')
    expect(validateStayDates('2026-12-08', '', TODAY)).toBe('请选择离店日期')
    expect(validateStayDates('2026/12/08', '2026-12-09', TODAY)).toBe('入住日期格式不正确')
    expect(validateStayDates('2026-12-08', '2026/12/09', TODAY)).toBe('离店日期格式不正确')
  })
})
