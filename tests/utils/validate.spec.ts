import { describe, expect, it } from 'vitest'

import { formatCode, formatDateTime, formatMoney } from '@/utils/format'
import { accountIssues, baseUrlIssues, passwordIssues } from '@/utils/validate'

describe('passwordIssues', () => {
  it('满足大小写+数字+特殊字符且不少于 10 位时通过', () => {
    expect(passwordIssues('Aa1234567!')).toEqual([])
  })

  it('逐条列出缺失项，而不是只报第一条', () => {
    const issues = passwordIssues('abc')
    expect(issues).toContain('不少于 10 位')
    expect(issues).toContain('含大写字母')
    expect(issues).toContain('含数字')
    expect(issues).toContain('含特殊字符')
  })
})

describe('accountIssues', () => {
  it('空账号提示必填', () => {
    expect(accountIssues('')).toBe('请输入登录账号')
  })

  it('长度边界 3–64 位', () => {
    expect(accountIssues('ab')).toBe('账号长度需 3–64 位')
    expect(accountIssues('a'.repeat(65))).toBe('账号长度需 3–64 位')
    expect(accountIssues('abc')).toBe('')
    expect(accountIssues('a'.repeat(64))).toBe('')
  })

  it('不允许空格', () => {
    expect(accountIssues('admin 01')).toBe('账号不能包含空格')
  })
})

describe('baseUrlIssues', () => {
  it('允许公网 https', () => {
    expect(baseUrlIssues('https://api.example.com/v1')).toBe('')
  })

  it('必须带 http(s) 协议头', () => {
    expect(baseUrlIssues('api.example.com')).toBe('需以 http:// 或 https:// 开头')
    expect(baseUrlIssues('ftp://api.example.com')).toBe('需以 http:// 或 https:// 开头')
    expect(baseUrlIssues('')).toBe('请输入接口基址')
  })

  it('拦截本机与云元数据地址（SSRF）', () => {
    expect(baseUrlIssues('http://localhost:8080')).toBe('不允许指向本机或云元数据地址')
    expect(baseUrlIssues('http://127.0.0.1')).toBe('不允许指向本机或云元数据地址')
    expect(baseUrlIssues('http://169.254.169.254/latest/meta-data')).toBe(
      '不允许指向本机或云元数据地址',
    )
  })

  it('拦截私网段', () => {
    expect(baseUrlIssues('http://10.0.0.8')).toBe('不允许指向内网地址')
    expect(baseUrlIssues('http://192.168.1.10')).toBe('不允许指向内网地址')
    expect(baseUrlIssues('http://172.16.0.5')).toBe('不允许指向内网地址')
    expect(baseUrlIssues('http://172.31.255.1')).toBe('不允许指向内网地址')
  })

  it('172.32 属于公网，不误杀', () => {
    expect(baseUrlIssues('http://172.32.0.1')).toBe('')
  })

  it('格式错误给出可读提示', () => {
    expect(baseUrlIssues('http://')).toBe('接口基址格式不正确')
    expect(baseUrlIssues('https://exa mple.com')).toBe('接口基址格式不正确')
  })
})

describe('formatMoney', () => {
  it('千分位 + 两位小数', () => {
    expect(formatMoney('1234.5')).toBe('1,234.50')
    expect(formatMoney('1234567.891')).toBe('1,234,567.89')
    expect(formatMoney(0)).toBe('0.00')
  })

  it('空值与非法值降级为 0.00，不抛错', () => {
    expect(formatMoney(null)).toBe('0.00')
    expect(formatMoney(undefined)).toBe('0.00')
    expect(formatMoney('')).toBe('0.00')
    expect(formatMoney('abc')).toBe('0.00')
  })
})

describe('formatDateTime / formatCode', () => {
  it('去掉 T 与秒', () => {
    expect(formatDateTime('2026-12-03T08:30:00')).toBe('2026-12-03 08:30')
    expect(formatDateTime(null)).toBe('-')
  })

  it('超长数字按字符串原样保留精度', () => {
    expect(formatCode('91440101MA5ABCDEF7')).toBe('91440101MA5ABCDEF7')
    expect(formatCode('')).toBe('-')
  })
})
