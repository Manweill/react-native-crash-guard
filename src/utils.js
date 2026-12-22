import {getConfig} from './config'

export const REDACTED = '[已脱敏]'

/**
 * 安全转字符串，任何异常都返回兜底值
 * @param {*} value
 * @returns {string}
 */
export const safeString = (value) => {
  try {
    if (value === null || value === undefined) return ''
    return typeof value === 'string' ? value : String(value)
  } catch (error) {
    return ''
  }
}

/**
 * 超长文本截断，避免一条记录把存储写爆
 * @param {*} value
 * @param {number} max
 * @returns {string}
 */
export const truncate = (value, max = 4000) => {
  const text = safeString(value)
  if (text.length <= max) return text
  return `${text.slice(0, max)}…（共 ${text.length} 字符，已截断）`
}

/**
 * 递归脱敏。崩溃现场的数据可能带 token、密码、票据，落盘前必须过滤。
 * @param {*} value
 * @param {number} depth
 * @returns {*}
 */
export const sanitize = (value, depth = 0) => {
  if (value === null || value === undefined) return value
  if (depth > 4) return '[层级过深]'

  const {redactKeys} = getConfig()
  const hitRedact = (key) =>
    redactKeys.some((word) =>
      safeString(key)
        .toLowerCase()
        .includes(word),
    )

  if (typeof value === 'string') return truncate(value, 1000)
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (typeof value === 'function') return '[Function]'
  if (typeof value !== 'object') return safeString(value)

  try {
    if (Array.isArray(value)) {
      return value.slice(0, 20).map((item) => sanitize(item, depth + 1))
    }
    if (value instanceof Error) {
      return {name: value.name, message: value.message, stack: truncate(value.stack, 4000)}
    }

    const result = {}
    Object.keys(value).forEach((key) => {
      result[key] = hitRedact(key) ? REDACTED : sanitize(value[key], depth + 1)
    })
    return result
  } catch (error) {
    return '[无法序列化]'
  }
}

/**
 * 时间格式化 yyyy-MM-dd HH:mm:ss
 * @param {number} timestamp
 * @returns {string}
 */
export const formatTime = (timestamp) => {
  if (!timestamp) return ''
  try {
    const date = new Date(timestamp)
    if (Number.isNaN(date.getTime())) return ''
    const pad = (num) => (num < 10 ? `0${num}` : `${num}`)
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
      date.getMinutes(),
    )}:${pad(date.getSeconds())}`
  } catch (error) {
    return ''
  }
}

/**
 * 根据错误信息 + 首帧生成指纹，用于同一次会话内对同一个错误去重
 * @param {object} record
 * @returns {string}
 */
export const fingerprintOf = (record) => {
  const {name = '', message = '', stack = ''} = record || {}
  const firstFrame =
    safeString(stack)
      .split('\n')
      .find((line, index) => index > 0 && line.trim()) || ''
  return `${name}|${message}|${firstFrame.trim()}`.slice(0, 200)
}

const INDENT = '  '

/**
 * 标量转可读文本
 * @param {*} value
 * @returns {string}
 */
const formatScalar = (value) => {
  if (value === null || value === undefined) return '-'
  if (typeof value === 'string') return value || '-'
  return String(value)
}

/**
 * 递归输出可读文本（对象分组、数组逐条）
 * @param {*} value
 * @param {number} depth
 * @returns {Array<string>}
 */
const printNode = (value, depth = 0) => {
  if (value === null || value === undefined) return ['-']

  if (Array.isArray(value)) {
    if (value.length === 0) return ['(空)']
    const lines = []
    value.forEach((item) => {
      if (item !== null && typeof item === 'object') {
        const sub = printNode(item, depth + 1)
        lines.push('-')
        sub.forEach((line) => lines.push(INDENT + line))
      } else {
        lines.push(`- ${formatScalar(item)}`)
      }
    })
    return lines
  }

  if (typeof value === 'object') {
    const keys = Object.keys(value)
    if (keys.length === 0) return ['(空)']
    const lines = []
    keys.forEach((key) => {
      const child = value[key]
      if (child !== null && typeof child === 'object') {
        lines.push(`${key}:`)
        printNode(child, depth + 1).forEach((line) => lines.push(INDENT + line))
      } else {
        lines.push(`${key}: ${formatScalar(child)}`)
      }
    })
    return lines
  }

  return [formatScalar(value)]
}

/**
 * 面包屑输出成单行，形如 `- [15:04:12] nav: 进入 RoomScreen`
 * @param {Array} items
 * @returns {Array<string>}
 */
const printBreadcrumbs = (items) => {
  if (!Array.isArray(items) || items.length === 0) return ['(无)']
  return items.map((item) => {
    const time = item && item.t ? `[${item.t}] ` : ''
    const category = item && item.category ? `${item.category}: ` : ''
    const message = (item && item.message) || ''
    let line = `- ${time}${category}${message}`
    if (item && item.data && Object.keys(item.data).length > 0) {
      line += ` | ${Object.keys(item.data)
        .map((key) => `${key}=${formatScalar(item.data[key])}`)
        .join(', ')}`
    }
    return line
  })
}

/**
 * 上下文按分组输出为可读文本，替代原始 JSON
 * @param {object} context
 * @returns {string}
 */
export const formatContext = (context) => {
  if (!context || Object.keys(context).length === 0) return '(无)'

  const groups = [
    ['app', 'App 信息'],
    ['device', '设备信息'],
    ['runtime', '运行时'],
    ['screen', '屏幕'],
    ['locale', '语言与时区'],
    ['extra', '业务上下文'],
    ['customLogs', '崩溃时采集的日志'],
    ['breadcrumbs', '最近操作'],
  ]

  const lines = []
  const handled = {}

  groups.forEach(([key, label]) => {
    if (!(key in context)) return
    handled[key] = true
    lines.push(`【${label}】`)
    const text = key === 'breadcrumbs' ? printBreadcrumbs(context[key]) : printNode(context[key])
    text.forEach((line) => lines.push(`${INDENT}${line}`))
    lines.push('')
  })

  Object.keys(context).forEach((key) => {
    if (handled[key]) return
    lines.push(`【${key}】`)
    printNode(context[key]).forEach((line) => lines.push(`${INDENT}${line}`))
    lines.push('')
  })

  return lines.join('\n').trim()
}

/**
 * 拼装成可直接复制 / 上报的纯文本
 * @param {object} record
 * @returns {string}
 */
export const formatRecord = (record) => {
  const data = record || {}
  const lines = []
  lines.push('========== 崩溃日志 ==========')
  lines.push(`时间: ${formatTime(data.occurredAt) || '-'}`)
  lines.push(`来源: ${data.source || '-'}${data.isFatal ? '（致命）' : ''}`)
  lines.push(`类型: ${data.name || '-'}`)
  lines.push(`信息: ${data.message || '-'}`)
  lines.push('')
  lines.push('【堆栈】')
  lines.push(data.stack || '(无堆栈信息)')

  if (data.componentStack) {
    lines.push('')
    lines.push('【组件栈】')
    lines.push(data.componentStack)
  }

  lines.push('')
  lines.push('【上下文】')
  try {
    lines.push(formatContext(data.context))
  } catch (error) {
    lines.push('[上下文无法格式化]')
  }

  return lines.join('\n')
}
