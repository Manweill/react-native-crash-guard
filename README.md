# react-native-crash-guard

面向 **React Native 0.72** 的全局崩溃捕获 + 友好提示 + 崩溃时拉取业务日志的组件。

唯一 peer 依赖是 `react-native-blob-util`（用于把日志写成文件），`react@18.2.x` / `react-native@0.72.x` 同样是 peerDependency。可独立发布，也可以直接放进任意 RN 0.72 工程使用。

## 能做什么

- **拦截 JS 崩溃，避免闪退**：替换 `ErrorUtils.setGlobalHandler`，异常不再抛给原生（RN 0.72 原生侧 `isFatal` 时抛 `JavascriptException` 让进程退出）。
- **React 渲染错误兜底**：`CrashBoundary` 捕获渲染 / 生命周期错误，页面不白屏。
- **原生弹窗提示**：用 RN 的 `Alert`（iOS `UIAlertController` / Android `AlertDialog`），底部两个文字按钮「导出日志」「关闭」。
- **导出日志**：点「导出日志」**一步直达**——直接把完整堆栈与上下文写成 `.log` 文件，并交给系统打开；不进入二次页面、不需要再点一次。
- **崩溃时拉取其他日志**：`onCrash(handler)` 注册 crash 事件回调，崩溃瞬间同步执行，业务方可自定义写入 MQTT、蓝牙、播放器、最近请求等数据。
- **重启后可回溯**：注入 storage 适配器后记录落盘，下次启动仍会提示上次的崩溃。

## 安装

```bash
npm i react-native-crash-guard react-native-blob-util
# 或本地联调
npm i ../react-native-crash-guard
```

> `react-native-blob-util` 是 peer 依赖，未安装时导出文件会失败（弹窗里会提示原因）。

## 接入（三步）

### 1. 入口最顶部安装

```js
// index.js
import CrashGuard from 'react-native-crash-guard'
import AsyncStorage from '@react-native-community/async-storage'

CrashGuard.installCrashGuard({
  storage: AsyncStorage, // 可选，注入后崩溃记录可跨启动保存
  // 业务自带的数据（appEntry、commitId、环境信息等）
  extraContext: () => ({
    appEntry: Config.APP_ENTRY,
    commitId: Config.COMMIT_ID,
    apiHost: EnvStorage.apiHost,
  }),
})
```

> 必须在 `AppRegistry.registerComponent` 之前调用，否则拦不住启动期错误。

### 2. 根组件包一层

```jsx
import CrashGuard from 'react-native-crash-guard'

export default () => (
  <CrashGuard.CrashGuardHost>
    <CrashGuard.CrashBoundary>
      <App />
    </CrashGuard.CrashBoundary>
  </CrashGuard.CrashGuardHost>
)
```

#### 默认自动采集的常规 App 信息（无需配置）

`context` 里默认包含：

| 分组 | 字段 |
| --- | --- |
| `app` | `version`、`buildNumber`、`name`、`bundleId`（宿主装了 react-native-device-info 时自动读取） |
| `device` | `os`、`osVersion`、`model`、`brand`、`manufacturer`、`systemName`、`deviceType`、`isTablet` |
| `runtime` | `reactNativeVersion`、`jsEngine`、`hermesVersion`、`isDev`、`appState` |
| `screen` | `width`、`height`、`scale`、`fontScale` |
| `locale` | `language`、`timezoneOffsetMinutes` |
| `breadcrumbs` | 最近操作面包屑 |

业务自己的字段（如 `appEntry`、`commitId`、`apiHost`）通过 `extraContext` 传入，落在 `context.extra`。

### 3. 用 crash 事件写入自定义日志

崩溃发生时**同步**回调，在回调里调用 `collect(name, value)`，或直接返回一个对象，数据会并入崩溃记录的 `context.customLogs`。

```js
import CrashGuard from 'react-native-crash-guard'

const stop = CrashGuard.onCrash((record, collect) => {
  collect('mqtt', {connected: mqttClient.isConnected(), topic: currentTopic})
  collect('bluetooth', {connected: bleStore.connected, devices: bleStore.devices.length})
  // 也可以直接 return 对象
  return {player: {state: player.state, url: player.url}}
})

// 不再需要时取消注册
// stop()
```

不依赖 React Hook，组件、MobX store、service、原生事件回调里都能注册。

## API

| 方法 | 说明 |
| --- | --- |
| `installCrashGuard(options)` | 安装全局捕获，入口调用一次 |
| `uninstallCrashGuard()` | 还原 handler（测试用） |
| `reportCrash(error, meta)` | 手动上报，返回落库记录 |
| `onCrash(handler)` | **crash 事件回调**，崩溃时同步调用，可自定义写入日志；返回取消注册函数 |
| `removeAllCrashHandlers()` | 清空全部 crash 回调 |
| `CrashGuardHost` | 根宿主，负责弹原生 Alert 并在点「导出日志」时导出文件 |
| `CrashBoundary` | React 错误边界 |
| `showCrashAlert(record, handlers)` | 单独调起原生弹窗（`{onExport, onClose}`） |
| `showMessage(title, message)` | 简单系统提示，用于导出/打开失败 |
| `addBreadcrumb(category, message, data)` | 记录操作面包屑 |
| `getRecords()` / `getUnreadRecord()` / `clearRecords()` | 读取 / 清空本地记录 |
| `collectDefaultContext()` | 采集默认上下文（常规 App 信息） |
| `buildFileName(record)` / `getExportDir()` | 导出文件名 / 导出目录 |
| `exportRecordToFile(record)` | 导出日志文件，返回 `{ok, fileName, path, error, openError}` |
| `openFile(path)` | 交给系统打开文件（iOS `presentOpenInMenu` / Android `ACTION_VIEW`） |
| `formatRecord(record)` | 把记录拼成可读日志文本 |
| `subscribe(listener)` | 订阅记录变化 |

`options` 主要字段：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `storage` | `{getItem,setItem,removeItem}` | 持久化适配器，不传则只存内存 |
| `maxRecords` | number | 本地最多保留条数，默认 20 |
| `devRethrow` | boolean | 开发环境是否把错误继续抛给 RN 红屏，默认 true |
| `texts` | object | 全部文案可覆盖，便于接入方自定义或国际化 |
| `onReport` | `(record) => void` | 每条记录生成后回调，可同步到自己的日志系统 |
| `extraContext` | `object \| () => object` | **业务自带的数据**（appEntry、环境信息等），并入 `context.extra` |
| `showAlertInDev` | boolean | 开发模式下是否也弹提示，默认 `false`（仍会记录日志） |
| `exportDir` | string | 导出到 `Documents/<exportDir>`，默认 `crash-logs` |
| `openAfterExport` | boolean | 导出成功后是否交给系统打开，默认 `true` |
| `fileExporter` | `({fileName, content, record}) => path` | 自定义导出器；不传则用 `react-native-blob-util` 写沙盒文件 |
| `fileNamePrefix` | string | 导出文件名前缀，默认 `crash`，最终形如 `crash-20261222-150312.log` |
| `redactKeys` | string[] | 命中即脱敏的字段名片段 |

## 能捕获什么，不能捕获什么

| 类型 | 能否捕获 | 说明 |
| --- | --- | --- |
| React 渲染 / 生命周期错误 | ✅ | `CrashBoundary` |
| 事件回调、定时器、原生回调抛错 | ✅ | 全局 handler |
| 未处理的 Promise rejection | ✅ | RN 0.72 的 Promise 追踪会走同一个 handler |
| 原生崩溃（Java 空指针、C++ 段错误、OOM） | ❌ | JS 层无法感知，需要原生 `UncaughtExceptionHandler` 或接入 Sentry/Bugly |

所以本组件的定位是「**拦住 JS 层崩溃并给出可读的现场信息**」；原生崩溃要靠下一次启动时读取本地记录来近似还原。

## 注意事项

- 弹窗用 RN 自带的 `Alert`，不依赖任何 UI 库，避免崩溃时主题 / Provider 已失效导致二次崩溃。
- 开发模式（`__DEV__`）默认**不弹窗**，避免打断调试；需要验证弹窗时设 `showAlertInDev: true`。
- 导出的 `.log` 是**分组可读文本**（基本信息 / 堆栈 / 组件栈 / 上下文分组），不是原始 JSON。
- 导出为文件：默认用 `react-native-blob-util` 写入 `Documents/crash-logs/crash-<时间戳>.log`，**导出成功后立即交给系统打开**（iOS `presentOpenInMenu` 弹系统「打开方式」，Android `ACTION_VIEW` 交给系统查看器），不在 App 内做预览；导出失败或打开失败会用系统提示说明原因。
- 崩溃记录默认脱敏 `token` / `password` / `secret` / `ticket` / `cookie` 等字段，接入方也可通过 `redactKeys` 追加。
- 同一会话内相同指纹的崩溃只弹一次，避免崩溃循环时反复弹窗。
- Hermes 下会自动把 `Error.stackTraceLimit` 抬到 50，保证栈信息完整。
- `onCrash` 回调必须是同步的（崩溃现场没有安全的异步时机），异步数据请提前缓存。
- 仅适配 RN 0.72（Hermes + 旧架构）；升级 RN 大版本时需复核 `ErrorUtils`、`react-native-blob-util` 等 API。

## License

MIT# react-native-crash-guard
