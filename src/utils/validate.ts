/** 前端校验规则，与后端 `core/security.validate_password_strength` 保持一致。 */

/** 与后端 `settings.pwd_min_length` 对齐 */
export const PWD_MIN_LENGTH = 10

/**
 * 返回密码不满足的原因列表；空数组表示通过。
 *
 * 前端只做**即时提示**，最终以后端校验为准（后端还会查弱口令字典）。
 */
export function passwordIssues(value: string): string[] {
  const reasons: string[] = []
  if (value.length < PWD_MIN_LENGTH) reasons.push(`不少于 ${PWD_MIN_LENGTH} 位`)
  if (!/[A-Z]/.test(value)) reasons.push('含大写字母')
  if (!/[a-z]/.test(value)) reasons.push('含小写字母')
  if (!/\d/.test(value)) reasons.push('含数字')
  if (!/[^A-Za-z0-9]/.test(value)) reasons.push('含特殊字符')
  return reasons
}

/** 账号：后端只约束 3–64 位，前端不加更严的格式限制，避免两边不一致 */
export function accountIssues(value: string): string {
  if (!value) return '请输入登录账号'
  if (value.length < 3 || value.length > 64) return '账号长度需 3–64 位'
  if (/\s/.test(value)) return '账号不能包含空格'
  return ''
}

/** 与后端 `schemas/supplier.check_base_url` 对齐：只允许 http(s) 且不能指向内网 */
export function baseUrlIssues(value: string): string {
  const raw = (value ?? '').trim()
  if (!raw) return '请输入接口基址'
  if (!/^https?:\/\//i.test(raw)) return '需以 http:// 或 https:// 开头'

  let host = ''
  try {
    host = new URL(raw).hostname.toLowerCase()
  } catch {
    return '接口基址格式不正确'
  }
  if (!host) return '接口基址缺少主机名'

  const blocked = ['localhost', '127.0.0.1', '0.0.0.0', '::1', '169.254.169.254']
  if (blocked.includes(host)) return '不允许指向本机或云元数据地址'
  if (/^(10\.|192\.168\.|127\.)/.test(host)) return '不允许指向内网地址'
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return '不允许指向内网地址'
  if (/^169\.254\./.test(host)) return '不允许指向链路本地地址'
  return ''
}
