/**
 * 组件配置。所有可变项集中在这里，避免散落在各模块。
 * 本组件不引入任何第三方依赖，保证可以独立发布、在任意 RN 工程里安装使用。
 */

const defaultTexts = {
  title: '应用遇到了一点问题',
  message: '错误信息已经记录，可以查看详情，或关闭提示继续使用。',
  viewDetail: '导出日志',
  close: '关闭',
  confirm: '知道了',
  exportFailed: '导出失败',
  openFailed: '打开文件失败',
  boundaryTitle: '这个页面出了点问题',
  boundaryMessage: '可以重试一次，或返回上一页继续使用。',
  retry: '重试',
}

const defaults = {
  // 开发环境保留系统红屏，避免自己的 handler 把调试信息吃掉
  devRethrow: true,
  // 本地最多保留多少条崩溃记录
  maxRecords: 20,
  // 面包屑上限
  maxBreadcrumbs: 50,
  // 持久化适配器，形如 {getItem(key), setItem(key, value), removeItem(key)}；
  // 不传则只保存在内存中（当次会话可见，重启丢失）
  storage: null,
  storageKey: 'rn-crash-guard:records',
  // 崩溃时是否自动弹出原生提示（release 生效）
  showAlert: true,
  // 开发模式（__DEV__）下是否也弹提示；默认关闭，避免打断调试
  showAlertInDev: false,
  // 自定义文案
  texts: defaultTexts,
  // 每条记录生成后的回调，便于接入方同步到自己的日志系统
  onReport: null,
  // 业务自带的额外上下文：函数或对象，会并入 record.context.extra
  extraContext: null,
  // 导出的文件名前缀，最终形如 crash-20261222-150312.log
  fileNamePrefix: 'crash',
  // 导出到沙盒 Documents 下的子目录
  exportDir: 'crash-logs',
  // 导出成功后是否直接打开文件
  openAfterExport: true,
  // 自定义导出器（默认用 react-native-blob-util 写沙盒文件）
  // 形如 ({fileName, content, record}) => Promise<path>
  fileExporter: null,
  // 字段名命中这些片段时做脱敏，避免 token / 密码写进日志
  redactKeys: ['token', 'password', 'passwd', 'secret', 'ticket', 'smkey', 'authorization', 'cookie'],
}

let config = {...defaults}

/**
 * 合并配置，返回最新配置
 * @param {object} options
 * @returns {object}
 */
export const configure = (options = {}) => {
  config = {
    ...config,
    ...options,
    texts: {...defaultTexts, ...(options.texts || config.texts || {})},
  }
  return config
}

/**
 * 读取当前配置
 * @returns {object}
 */
export const getConfig = () => config

export {defaultTexts}
