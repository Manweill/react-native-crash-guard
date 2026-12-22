import {configure, getConfig} from './config'
import {reportCrash} from './report'
import {hydrate} from './store'

let installed = false
let originalHandler = null

/**
 * 安装全局崩溃捕获。
 * 必须在 App 入口最顶部调用（早于任何业务组件），否则拦不住启动期错误。
 *
 * 原理：RN 0.72 在 InitializeCore 阶段通过 ErrorUtils.setGlobalHandler 安装了默认 handler，
 * 该 handler 最终调用原生 ExceptionsManager；isFatal 时原生侧会抛 JavascriptException 让进程退出。
 * 这里把它换成自己的实现，并且不向上抛，从而让 JS 层异常不再导致闪退。
 *
 * 注意：只能拦 JS 异常。原生崩溃（Java 空指针、C++ 段错误、OOM）无法在 JS 层捕获。
 *
 * @param {object} options 见 config.js
 * @returns {boolean} 是否本次调用完成了安装
 */
export const installCrashGuard = (options = {}) => {
  configure(options)

  if (installed) return false
  installed = true

  // Hermes 默认 stackTraceLimit 只有 10，栈会被截断
  try {
    if (typeof Error.stackTraceLimit === 'number') {
      Error.stackTraceLimit = Math.max(Error.stackTraceLimit, 50)
    }
  } catch (error) {
    // 忽略
  }

  hydrate()

  const errorUtils = typeof global !== 'undefined' ? global.ErrorUtils : undefined
  if (!errorUtils || typeof errorUtils.setGlobalHandler !== 'function') {
    // 非 RN 环境，保留 ErrorBoundary 的能力
    return true
  }

  originalHandler = typeof errorUtils.getGlobalHandler === 'function' ? errorUtils.getGlobalHandler() : null

  errorUtils.setGlobalHandler((error, isFatal) => {
    try {
      reportCrash(error, {source: 'global', isFatal: !!isFatal})
    } catch (e) {
      // 兜底：连上报都失败时也不能让异常继续冒泡
    }

    const {devRethrow} = getConfig()
    const isDev = typeof __DEV__ !== 'undefined' && __DEV__
    // 开发期保留红屏，方便定位问题
    if (isDev && devRethrow && typeof originalHandler === 'function') {
      try {
        originalHandler(error, isFatal)
      } catch (e) {
        // 忽略
      }
    }
  })

  return true
}

/**
 * 恢复被替换的全局 handler，主要给测试用
 */
export const uninstallCrashGuard = () => {
  const errorUtils = typeof global !== 'undefined' ? global.ErrorUtils : undefined
  if (!installed || !errorUtils || !originalHandler) {
    installed = false
    return
  }
  try {
    errorUtils.setGlobalHandler(originalHandler)
  } catch (error) {
    // 忽略
  }
  originalHandler = null
  installed = false
}
