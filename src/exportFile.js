import {Platform} from 'react-native'
import ReactNativeBlobUtil from 'react-native-blob-util'
import {getConfig} from './config'
import {formatRecord} from './utils'

const pad = (num) => (num < 10 ? `0${num}` : `${num}`)

/**
 * 导出文件的 MIME 类型
 */
const MIME_TYPE = 'text/plain'

/**
 * 生成导出文件名，形如 crash-20261222-150312.log
 * @param {object} record
 * @returns {string}
 */
export const buildFileName = (record) => {
  const {fileNamePrefix} = getConfig()
  const date = new Date((record && record.occurredAt) || Date.now())
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(
    date.getMinutes(),
  )}${pad(date.getSeconds())}`
  return `${fileNamePrefix}-${stamp}.log`
}

/**
 * 导出目录：<App 沙盒 Documents>/crash-logs
 * @returns {string}
 */
export const getExportDir = () => {
  const {exportDir} = getConfig()
  const base = ReactNativeBlobUtil.fs.dirs.DocumentDir
  return exportDir ? `${base}/${exportDir}` : `${base}/crash-logs`
}

/**
 * 默认文件导出器：用 react-native-blob-util 写入沙盒目录。
 * @param {object} payload {fileName, content}
 * @returns {Promise<string>} 文件绝对路径
 */
const defaultFileExporter = async ({fileName, content}) => {
  const fs = ReactNativeBlobUtil.fs
  const dir = getExportDir()

  const dirExists = await fs.exists(dir)
  if (!dirExists) await fs.mkdir(dir)

  const path = `${dir}/${fileName}`
  await fs.writeFile(path, content, 'utf8')
  return path
}

/**
 * 交给原生系统打开文件（不在 App 内做预览）：
 * - iOS：presentOpenInMenu，弹出系统「打开方式」，由用户选择 App
 * - Android：ACTION_VIEW，交给系统选择查看器
 * @param {string} path 文件绝对路径
 * @returns {Promise<{ok: boolean, error: string}>}
 */
export const openFile = async (path) => {
  if (!path) return {ok: false, error: '文件路径为空'}

  try {
    if (Platform.OS === 'ios') {
      await ReactNativeBlobUtil.ios.presentOpenInMenu(path)
    } else {
      await ReactNativeBlobUtil.android.actionViewIntent(path, MIME_TYPE)
    }
    return {ok: true, error: ''}
  } catch (error) {
    const message = (error && error.message) || String(error || '')
    return {ok: false, error: message || '打开文件失败'}
  }
}

/**
 * 把崩溃日志导出成文件，导出成功后按配置直接打开。
 * 默认用 react-native-blob-util 写到沙盒；接入方也可通过 config.fileExporter 自定义。
 *
 * @param {object} record 崩溃记录
 * @returns {Promise<{ok: boolean, fileName: string, path: string, error: string, openError: string}>}
 */
export const exportRecordToFile = async (record) => {
  if (!record) return {ok: false, fileName: '', path: '', error: '没有可导出的崩溃记录', openError: ''}

  const {fileExporter, openAfterExport} = getConfig()
  const fileName = buildFileName(record)
  const content = formatRecord(record)
  const exporter = typeof fileExporter === 'function' ? fileExporter : defaultFileExporter

  let path = ''
  try {
    const result = await exporter({fileName, content, record})
    path = typeof result === 'string' ? result : (result && result.path) || ''
  } catch (error) {
    return {ok: false, fileName, path: '', error: (error && error.message) || '导出失败', openError: ''}
  }

  let openError = ''
  if (openAfterExport !== false && path) {
    const opened = await openFile(path)
    if (!opened.ok) openError = opened.error
  }

  return {ok: true, fileName, path, error: '', openError}
}
