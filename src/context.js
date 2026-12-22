import {AppState, Dimensions, NativeModules, PixelRatio, Platform} from 'react-native'
import {safeString} from './utils'

/**
 * 读取宿主已安装的 react-native-device-info 原生模块常量。
 * 不引入该依赖：没有安装时返回空对象，有则零成本拿到 App 版本 / 构建号 / 机型等常规信息。
 * @returns {object}
 */
const readDeviceInfo = () => {
  try {
    const native = NativeModules && NativeModules.RNDeviceInfo
    if (!native) return {}
    const constants = typeof native.getConstants === 'function' ? native.getConstants() : native
    return constants || {}
  } catch (error) {
    return {}
  }
}

/**
 * 读取 Hermes 版本号
 * @returns {string}
 */
const readHermesVersion = () => {
  try {
    const hermes = typeof global !== 'undefined' ? global.HermesInternal : null
    if (!hermes) return ''
    const props = typeof hermes.getRuntimeProperties === 'function' ? hermes.getRuntimeProperties() : null
    return safeString(props && props['OSS Release Version'])
  } catch (error) {
    return ''
  }
}

/**
 * 读取 React Native 版本
 * @param {object} constants Platform.constants
 * @returns {string}
 */
const readReactNativeVersion = (constants) => {
  try {
    const version = constants && constants.reactNativeVersion
    if (!version) return ''
    return `${version.major}.${version.minor}.${version.patch}`
  } catch (error) {
    return ''
  }
}

/**
 * 读取屏幕信息
 * @returns {object}
 */
const readScreen = () => {
  try {
    const win = Dimensions.get('window')
    return {
      width: win.width,
      height: win.height,
      scale: PixelRatio.get(),
      fontScale: PixelRatio.getFontScale(),
    }
  } catch (error) {
    return {}
  }
}

/**
 * 读取语言与时区
 * @returns {object}
 */
const readLocale = () => {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale
    return {language: safeString(locale), timezoneOffsetMinutes: new Date().getTimezoneOffset()}
  } catch (error) {
    return {}
  }
}

/**
 * 采集常规 App 信息（默认上下文）。
 * 全部通过 RN 核心 API 或宿主原生常量获取，不依赖任何第三方库。
 * @returns {object}
 */
export const collectDefaultContext = () => {
  const constants = (Platform && Platform.constants) || {}
  const deviceInfo = readDeviceInfo()
  const isIOS = Platform && Platform.OS === 'ios'
  const hermesVersion = readHermesVersion()

  return {
    app: {
      version: safeString(deviceInfo.appVersion),
      buildNumber: safeString(deviceInfo.buildNumber),
      name: safeString(deviceInfo.appName),
      bundleId: safeString(deviceInfo.bundleId),
    },
    device: {
      os: safeString(Platform && Platform.OS),
      osVersion: safeString(isIOS ? constants.osVersion : constants.Release || (Platform && Platform.Version)),
      model: safeString(deviceInfo.model || constants.Model),
      brand: safeString(deviceInfo.brand || constants.Brand),
      manufacturer: safeString(constants.Manufacturer),
      systemName: safeString(deviceInfo.systemName || constants.systemName),
      deviceType: safeString(deviceInfo.deviceType),
      isTablet: typeof deviceInfo.isTablet === 'boolean' ? deviceInfo.isTablet : undefined,
    },
    runtime: {
      reactNativeVersion: readReactNativeVersion(constants),
      jsEngine: hermesVersion ? 'hermes' : 'jsc',
      hermesVersion,
      isDev: typeof __DEV__ !== 'undefined' ? __DEV__ : false,
      appState: safeString(AppState && AppState.currentState),
    },
    screen: readScreen(),
    locale: readLocale(),
  }
}
