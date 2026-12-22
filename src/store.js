import {getConfig} from './config'
import {fingerprintOf} from './utils'

let records = []
let listeners = new Set()
let hydrated = false
let seq = 0

/**
 * 统一延后一个 tick 执行：崩溃可能发生在其他组件的渲染阶段，
 * 立刻通知订阅方会触发「渲染期间 setState」的告警。
 * @param {function} fn
 */
const schedule = (fn) => {
  try {
    setTimeout(fn, 0)
  } catch (error) {
    fn()
  }
}

const notify = () => {
  listeners.forEach((listener) => {
    try {
      listener(records.slice())
    } catch (error) {
      // 订阅方出错不能影响崩溃记录本身
    }
  })
}

/**
 * 订阅记录变化
 * @param {function} listener
 * @returns {function} 取消订阅
 */
export const subscribe = (listener) => {
  if (typeof listener !== 'function') return () => {}
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * 从持久化介质里恢复历史记录（只执行一次）
 * @returns {Promise<Array>}
 */
export const hydrate = async () => {
  if (hydrated) return records.slice()
  hydrated = true

  const {storage, storageKey} = getConfig()
  if (!storage || typeof storage.getItem !== 'function') return records.slice()

  try {
    const raw = await storage.getItem(storageKey)
    if (raw) {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
      if (Array.isArray(parsed)) {
        records = parsed.map((item) => ({...item, fingerprint: item.fingerprint || fingerprintOf(item)}))
      }
    }
  } catch (error) {
    // 历史数据损坏时忽略，不能阻塞启动
  }

  schedule(notify)
  return records.slice()
}

const persist = () => {
  const {storage, storageKey} = getConfig()
  if (!storage || typeof storage.setItem !== 'function') return
  try {
    Promise.resolve(storage.setItem(storageKey, JSON.stringify(records))).catch(() => {})
  } catch (error) {
    // 落盘失败不影响弹窗
  }
}

/**
 * 新增一条崩溃记录（内存 + 持久化），并通知订阅方
 * @param {object} record
 * @returns {object}
 */
export const addRecord = (record) => {
  const {maxRecords} = getConfig()
  const next = {
    ...record,
    id: record.id || `${Date.now()}-${++seq}`,
    fingerprint: record.fingerprint || fingerprintOf(record),
    read: false,
  }

  records = [next, ...records].slice(0, maxRecords)
  persist()
  // 崩溃可能发生在别的组件的渲染阶段，延后一个 tick 通知，避免渲染期 setState
  schedule(notify)
  return next
}

/**
 * 取全部记录（新的在前）
 * @returns {Array}
 */
export const getRecords = () => records.slice()

/**
 * 取第一条未读记录
 * @returns {object|null}
 */
export const getUnreadRecord = () => records.find((item) => !item.read) || null

/**
 * 标记已读
 * @param {string} id
 */
export const markRead = (id) => {
  let changed = false
  records = records.map((item) => {
    if (item.id !== id || item.read) return item
    changed = true
    return {...item, read: true}
  })
  if (changed) {
    persist()
    schedule(notify)
  }
}

/**
 * 删除单条记录
 * @param {string} id
 */
export const removeRecord = (id) => {
  const next = records.filter((item) => item.id !== id)
  if (next.length === records.length) return
  records = next
  persist()
  schedule(notify)
}

/**
 * 清空全部记录
 */
export const clearRecords = () => {
  records = []
  const {storage, storageKey} = getConfig()
  if (storage && typeof storage.removeItem === 'function') {
    try {
      Promise.resolve(storage.removeItem(storageKey)).catch(() => {})
    } catch (error) {
      // 忽略
    }
  }
  schedule(notify)
}
