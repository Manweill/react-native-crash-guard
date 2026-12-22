import * as React from 'react'

export interface CrashStorage {
  getItem(key: string): Promise<string | null> | string | null
  setItem(key: string, value: string): Promise<void> | void
  removeItem?(key: string): Promise<void> | void
}

export interface CrashTexts {
  title: string
  message: string
  viewDetail: string
  close: string
  confirm: string
  exportFailed: string
  openFailed: string
  boundaryTitle: string
  boundaryMessage: string
  retry: string
}

export interface CrashRecord {
  id: string
  fingerprint: string
  occurredAt: number
  source: 'global' | 'boundary' | string
  isFatal: boolean
  name: string
  message: string
  stack: string
  componentStack: string
  context: Record<string, any>
  read: boolean
}

export interface CrashGuardOptions {
  devRethrow?: boolean
  maxRecords?: number
  maxBreadcrumbs?: number
  storage?: CrashStorage | null
  storageKey?: string
  showAlert?: boolean
  /** 开发模式下是否也弹提示，默认 false */
  showAlertInDev?: boolean
  texts?: Partial<CrashTexts>
  onReport?: (record: CrashRecord) => void
  extraContext?: Record<string, any> | (() => Record<string, any>)
  fileNamePrefix?: string
  exportDir?: string
  openAfterExport?: boolean
  fileExporter?: (payload: {
    fileName: string
    content: string
    record: CrashRecord
  }) => Promise<string | {path?: string} | void> | string | void
  redactKeys?: string[]
}

export interface CrashGuardHostProps {
  children?: React.ReactNode
}

export interface CrashBoundaryProps {
  children?: React.ReactNode
  fallback?: React.ReactNode | ((args: {error: Error; reset: () => void}) => React.ReactNode)
  onReset?: () => void
}

export interface CrashGuardApi {
  /** 采集常规 App 信息的默认上下文（App 版本/机型/系统/RN/Hermes/屏幕/语言等） */
  collectDefaultContext(): Record<string, any>
  /** 安装全局崩溃捕获，必须在 App 入口最顶部调用 */
  installCrashGuard(options?: CrashGuardOptions): boolean
  /** 恢复被替换的全局 handler，主要给测试用 */
  uninstallCrashGuard(): void
  configure(options?: CrashGuardOptions): CrashGuardOptions
  getConfig(): CrashGuardOptions
  defaultTexts: CrashTexts
  /** 统一上报入口，ErrorBoundary 与全局 handler 都走这里 */
  reportCrash(error: any, meta?: {source?: string; isFatal?: boolean; componentStack?: string}): CrashRecord
  getLastReport(): CrashRecord | null
  /** crash 事件：崩溃时同步回调，可在这里自定义写入其他日志数据 */
  onCrash(handler: (record: CrashRecord, collect: (name: string, value: any) => void) => any): () => void
  removeAllCrashHandlers(): void
  /** 根宿主：包裹业务树，负责弹原生提示与日志详情 */
  CrashGuardHost: React.ComponentType<CrashGuardHostProps>
  /** React 错误边界 */
  CrashBoundary: React.ComponentType<CrashBoundaryProps>
  /** 原生弹窗：底部「导出日志 / 关闭」 */
  showCrashAlert(
    record: CrashRecord,
    handlers?: {onExport?: (record: CrashRecord) => void; onClose?: (record: CrashRecord) => void},
  ): boolean
  /** 简单系统提示（导出失败 / 打开失败） */
  showMessage(title: string, message: string): void
  addBreadcrumb(category: string, message: string, data?: any): void
  clearBreadcrumbs(): void
  getBreadcrumbs(): Array<{t: string; category: string; message: string; data?: any}>
  getRecords(): CrashRecord[]
  getUnreadRecord(): CrashRecord | null
  markRead(id: string): void
  removeRecord(id: string): void
  clearRecords(): void
  hydrate(): Promise<CrashRecord[]>
  subscribe(listener: (records: CrashRecord[]) => void): () => void
  formatRecord(record: CrashRecord): string
  formatTime(timestamp: number): string
  sanitize(value: any, depth?: number): any
  buildFileName(record?: CrashRecord): string
  getExportDir(): string
  openFile(path: string): Promise<{ok: boolean; error: string}>
  exportRecordToFile(
    record: CrashRecord,
  ): Promise<{ok: boolean; fileName: string; path: string; error: string; openError: string}>
}

declare const CrashGuard: CrashGuardApi
export default CrashGuard

/* 具名导出（与 CrashGuard 上的方法一致） */
export function collectDefaultContext(): Record<string, any>
export function installCrashGuard(options?: CrashGuardOptions): boolean
export function uninstallCrashGuard(): void
export function configure(options?: CrashGuardOptions): CrashGuardOptions
export function getConfig(): CrashGuardOptions
export const defaultTexts: CrashTexts
export function reportCrash(
  error: any,
  meta?: {source?: string; isFatal?: boolean; componentStack?: string},
): CrashRecord
export function getLastReport(): CrashRecord | null
export function onCrash(
  handler: (record: CrashRecord, collect: (name: string, value: any) => void) => any,
): () => void
export function removeAllCrashHandlers(): void
export const CrashGuardHost: React.ComponentType<CrashGuardHostProps>
export const CrashBoundary: React.ComponentType<CrashBoundaryProps>
export function showCrashAlert(
  record: CrashRecord,
  handlers?: {onExport?: (record: CrashRecord) => void; onClose?: (record: CrashRecord) => void},
): boolean
export function showMessage(title: string, message: string): void
export function addBreadcrumb(category: string, message: string, data?: any): void
export function clearBreadcrumbs(): void
export function getBreadcrumbs(): Array<{t: string; category: string; message: string; data?: any}>
export function getRecords(): CrashRecord[]
export function getUnreadRecord(): CrashRecord | null
export function markRead(id: string): void
export function removeRecord(id: string): void
export function clearRecords(): void
export function hydrate(): Promise<CrashRecord[]>
export function subscribe(listener: (records: CrashRecord[]) => void): () => void
export function formatRecord(record: CrashRecord): string
export function formatTime(timestamp: number): string
export function sanitize(value: any, depth?: number): any
export function buildFileName(record?: CrashRecord): string
export function getExportDir(): string
export function openFile(path: string): Promise<{ok: boolean; error: string}>
export function exportRecordToFile(
  record: CrashRecord,
): Promise<{ok: boolean; fileName: string; path: string; error: string; openError: string}>