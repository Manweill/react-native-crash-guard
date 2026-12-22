import {installCrashGuard, uninstallCrashGuard} from './install'
import {reportCrash, getLastReport, onCrash, removeAllCrashHandlers} from './report'
import {configure, getConfig, defaultTexts} from './config'
import {collectDefaultContext} from './context'
import CrashGuardHost from './CrashGuardHost'
import CrashBoundary from './CrashBoundary'
import {showCrashAlert, showMessage} from './showCrashAlert'
import {addBreadcrumb, clearBreadcrumbs, getBreadcrumbs} from './breadcrumbs'
import {getRecords, getUnreadRecord, markRead, removeRecord, clearRecords, hydrate, subscribe} from './store'
import {buildFileName, exportRecordToFile, getExportDir, openFile} from './exportFile'
import {formatRecord, formatTime, sanitize} from './utils'

/**
 * 统一命名空间：所有能力都挂在 CrashGuard 上，调用时统一 CrashGuard.xxx()。
 */
const CrashGuard = {
  // 安装 / 上报
  installCrashGuard,
  uninstallCrashGuard,
  reportCrash,
  getLastReport,
  onCrash,
  removeAllCrashHandlers,
  // 配置 / 上下文
  configure,
  getConfig,
  defaultTexts,
  collectDefaultContext,
  // 组件
  CrashGuardHost,
  CrashBoundary,
  showCrashAlert,
  showMessage,
  // 面包屑
  addBreadcrumb,
  clearBreadcrumbs,
  getBreadcrumbs,
  // 记录
  getRecords,
  getUnreadRecord,
  markRead,
  removeRecord,
  clearRecords,
  hydrate,
  subscribe,
  // 工具
  formatRecord,
  formatTime,
  sanitize,
  buildFileName,
  getExportDir,
  exportRecordToFile,
  openFile,
}

export default CrashGuard

// 同时保留具名导出，方便按需引入
export {
  installCrashGuard,
  uninstallCrashGuard,
  reportCrash,
  getLastReport,
  onCrash,
  removeAllCrashHandlers,
  configure,
  getConfig,
  defaultTexts,
  collectDefaultContext,
  CrashGuardHost,
  CrashBoundary,
  showCrashAlert,
  showMessage,
  addBreadcrumb,
  clearBreadcrumbs,
  getBreadcrumbs,
  getRecords,
  getUnreadRecord,
  markRead,
  removeRecord,
  clearRecords,
  hydrate,
  subscribe,
  formatRecord,
  formatTime,
  sanitize,
  buildFileName,
  getExportDir,
  exportRecordToFile,
  openFile,
}
