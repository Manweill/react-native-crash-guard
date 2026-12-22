import {Alert} from 'react-native'
import {getConfig} from './config'

/**
 * 用系统原生弹窗（iOS: UIAlertController / Android: AlertDialog）弹出崩溃提示。
 * 底部两个文字按钮：导出日志 / 关闭。
 *
 * 点「导出日志」直接导出文件，不再二次弹窗确认。
 *
 * @param {object} record 崩溃记录
 * @param {object} handlers {onExport(record), onClose(record)}
 * @returns {boolean} 是否成功调起
 */
export const showCrashAlert = (record, handlers = {}) => {
  const {title, message, viewDetail, close} = getConfig().texts
  const {onExport, onClose} = handlers

  try {
    Alert.alert(
      title,
      message,
      [
        {
          text: viewDetail,
          onPress: () => {
            if (typeof onExport === 'function') onExport(record)
          },
        },
        {
          text: close,
          style: 'cancel',
          onPress: () => {
            if (typeof onClose === 'function') onClose(record)
          },
        },
      ],
      {cancelable: false},
    )
    return true
  } catch (error) {
    return false
  }
}

/**
 * 简单系统提示，用于导出失败 / 打开失败等场景
 * @param {string} title
 * @param {string} message
 */
export const showMessage = (title, message) => {
  const {confirm} = getConfig().texts
  try {
    Alert.alert(title, message, [{text: confirm}], {cancelable: true})
  } catch (error) {
    // 弹窗失败不影响主流程
  }
}
