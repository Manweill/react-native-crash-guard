import React from 'react'
import {getConfig} from './config'
import {exportRecordToFile} from './exportFile'
import {showCrashAlert, showMessage} from './showCrashAlert'
import {getRecords, hydrate, markRead, subscribe} from './store'

/**
 * 根宿主组件。放在 App 最外层包裹业务树即可：
 *
 * <CrashGuardHost>
 *   <App />
 * </CrashGuardHost>
 *
 * 崩溃时弹系统原生 Alert（底部按钮：导出日志 / 关闭）：
 * - 点「导出日志」→ 直接导出 .log 文件并交给系统打开，不再进入二次页面
 * - 点「关闭」→ 标记已读
 * 因为挂在业务树之外，即使业务组件崩了也能正常显示。
 */
export default function CrashGuardHost({children}) {
  const stateRef = React.useRef({alerting: false, exporting: false, shown: new Set()})
  const pumpRef = React.useRef(null)

  const pump = React.useCallback(() => {
    const state = stateRef.current
    if (state.alerting || state.exporting) return

    const {showAlert, showAlertInDev, texts} = getConfig()
    if (!showAlert) return

    // 开发模式默认不弹，避免打断调试；需要时把 showAlertInDev 设为 true
    const isDev = typeof __DEV__ !== 'undefined' && __DEV__
    if (isDev && !showAlertInDev) return

    const next = getRecords().find((item) => !item.read && !state.shown.has(item.fingerprint))
    if (!next) return

    state.alerting = true
    state.shown.add(next.fingerprint)

    showCrashAlert(next, {
      onExport: async (record) => {
        state.alerting = false
        state.exporting = true

        const result = await exportRecordToFile(record)

        state.exporting = false
        markRead(record.id)

        if (!result.ok) {
          showMessage(texts.exportFailed, result.error)
        } else if (result.openError) {
          showMessage(texts.openFailed, `${result.path}\n${result.openError}`)
        }

        if (pumpRef.current) pumpRef.current()
      },
      onClose: (record) => {
        state.alerting = false
        markRead(record.id)
        if (pumpRef.current) pumpRef.current()
      },
    })
  }, [])

  React.useEffect(() => {
    pumpRef.current = pump
  }, [pump])

  React.useEffect(() => {
    let alive = true
    const sync = () => {
      if (alive && pumpRef.current) pumpRef.current()
    }
    const unsubscribe = subscribe(sync)
    hydrate().then(() => {
      if (alive && pumpRef.current) pumpRef.current()
    })
    return () => {
      alive = false
      unsubscribe()
    }
  }, [])

  return <>{children}</>
}
