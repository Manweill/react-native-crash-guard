import {getConfig} from './config'
import {safeString, formatTime, sanitize, truncate} from './utils'

/**
 * 面包屑：记录崩溃前的关键操作路径（导航、请求、蓝牙事件……）。
 * 崩溃记录里会带上最近若干条，便于还原现场。
 */
const breadcrumbs = []

/**
 * 记录一条面包屑
 * @param {string} category 分类，如 nav / request / mqtt / ble
 * @param {string} message 描述
 * @param {object} data 附加数据
 */
export const addBreadcrumb = (category, message, data) => {
  try {
    const {maxBreadcrumbs} = getConfig()
    breadcrumbs.push({
      t: formatTime(Date.now()),
      category: safeString(category),
      message: truncate(message, 500),
      data: data === undefined ? undefined : sanitize(data),
    })
    if (breadcrumbs.length > maxBreadcrumbs) {
      breadcrumbs.splice(0, breadcrumbs.length - maxBreadcrumbs)
    }
  } catch (error) {
    // 面包屑失败不能影响业务
  }
}

/**
 * 清空面包屑
 */
export const clearBreadcrumbs = () => {
  breadcrumbs.length = 0
}

/**
 * 取最近的面包屑副本
 * @returns {Array}
 */
export const getBreadcrumbs = () => breadcrumbs.slice()
