import {getConfig} from './config'
import {addRecord} from './store'
import {getBreadcrumbs} from './breadcrumbs'
import {collectDefaultContext} from './context'
import {safeString, sanitize, truncate, fingerprintOf} from './utils'

let lastGlobal = null
let crashHandlers = []

/**
 * 注册 crash 事件回调：崩溃发生时会被同步调用，用于让业务方自定义写入其他日志数据。
 *
 * 回调参数：
 * - record: 当前崩溃记录（只读参考）
 * - collect(name, value): 写入自定义数据，name 会作为自定义日志的字段名
 * - 回调也可以直接返回一个对象，对象会被并入自定义日志
 *
 * @param {function} handler (record, collect) => object | void
 * @returns {function} 取消注册
 */
export const onCrash = (handler) => {
  if (typeof handler !== 'function') return () => {}
  crashHandlers.push(handler)
  return () => {
    crashHandlers = crashHandlers.filter((item) => item !== handler)
  }
}

/**
 * 清空全部 crash 回调（主要给测试用）
 */
export const removeAllCrashHandlers = () => {
  crashHandlers = []
}

/**
 * 采集上下文：默认上下文（常规 App 信息）+ 面包屑 + 业务额外上下文。
 * @returns {object}
 */
const buildContext = () => {
  const context = {
    ...collectDefaultContext(),
    breadcrumbs: getBreadcrumbs(),
  }

  const {extraContext} = getConfig()
  if (extraContext !== null && extraContext !== undefined) {
    try {
      const extra = typeof extraContext === 'function' ? extraContext() : extraContext
      if (extra !== null && extra !== undefined) context.extra = sanitize(extra)
    } catch (error) {
      context.extra = `[采集失败] ${safeString(error && error.message)}`
    }
  }

  return context
}

/**
 * 同步执行 crash 回调，收集业务方自定义写入的日志。
 * 任意一个回调抛错都不能影响其他回调和崩溃处理本身。
 * @param {object} record
 * @returns {object}
 */
const runCrashHandlers = (record) => {
  const customLogs = {}
  const failed = []

  const collect = (key, value) => {
    if (!key) return
    try {
      customLogs[key] = sanitize(value)
    } catch (e) {
      customLogs[key] = '[采集失败]'
    }
  }

  crashHandlers.slice().forEach((handler) => {
    try {
      const result = handler(record, collect)
      if (result && typeof result === 'object' && !Array.isArray(result)) {
        Object.keys(result).forEach((key) => collect(key, result[key]))
      }
    } catch (error) {
      failed.push(safeString(error && error.message))
    }
  })

  if (failed.length > 0) customLogs.__failed = failed
  return customLogs
}

/**
 * 统一上报入口。全局 handler 与 ErrorBoundary 都走这里。
 *
 * 流程：
 * 1. 构建基础上下文
 * 2. 同步执行 crash 回调，业务方通过 collect(name, value) 写入自定义日志
 * 3. 落库并通知 onReport
 *
 * @param {*} error 错误对象
 * @param {object} meta {source, isFatal, componentStack}
 * @returns {object} 落库后的崩溃记录
 */
export const reportCrash = (error, meta = {}) => {
  const {source = 'global', isFatal = false, componentStack = ''} = meta

  let context = {}
  try {
    context = buildContext()
  } catch (e) {
    context = {__contextError: safeString(e && e.message)}
  }

  const name = safeString(error && error.name) || 'Error'
  const message = truncate(safeString(error && error.message) || safeString(error), 2000)
  const stack = truncate(safeString(error && error.stack), 20000)

  const record = {
    occurredAt: Date.now(),
    source,
    isFatal,
    name,
    message,
    stack,
    componentStack: truncate(componentStack, 8000),
    context,
  }

  try {
    record.context.customLogs = runCrashHandlers(record)
  } catch (e) {
    record.context.customLogs = {__failed: [safeString(e && e.message)]}
  }

  record.fingerprint = fingerprintOf(record)
  lastGlobal = record

  try {
    const saved = addRecord(record)

    const {onReport} = getConfig()
    if (typeof onReport === 'function') {
      try {
        onReport(saved)
      } catch (e) {
        // 接入方回调异常不能影响弹窗
      }
    }
    return saved
  } catch (e) {
    return record
  }
}

/**
 * 取最近一次上报的记录（调试用）
 * @returns {object|null}
 */
export const getLastReport = () => lastGlobal
