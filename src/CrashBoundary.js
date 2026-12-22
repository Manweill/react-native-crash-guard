import React from 'react'
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native'
import {getConfig} from './config'
import {reportCrash} from './report'

/**
 * React 错误边界。只能捕获渲染 / 生命周期 / 构造函数里的错误，
 * 事件回调、定时器、原生回调里的错误由 installCrashGuard 的全局 handler 兜住，两者要一起用。
 */
export default class CrashBoundary extends React.Component {
  state = {error: null}

  static getDerivedStateFromError(error) {
    return {error}
  }

  componentDidCatch(error, info) {
    reportCrash(error, {
      source: 'boundary',
      componentStack: (info && info.componentStack) || '',
    })
  }

  reset = () => {
    this.setState({error: null})
    if (typeof this.props.onReset === 'function') this.props.onReset()
  }

  render() {
    const {error} = this.state
    if (!error) return this.props.children

    const {fallback} = this.props
    if (typeof fallback === 'function') return fallback({error, reset: this.reset})
    if (fallback) return fallback

    const {texts} = getConfig()
    return (
      <View style={styles.container}>
        <Text style={styles.title}>{texts.boundaryTitle}</Text>
        <Text style={styles.message}>{texts.boundaryMessage}</Text>
        <TouchableOpacity style={styles.button} activeOpacity={0.7} onPress={this.reset}>
          <Text style={styles.buttonText}>{texts.retry}</Text>
        </TouchableOpacity>
      </View>
    )
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    backgroundColor: '#FFFFFF',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#1F2933',
  },
  message: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 21,
    color: '#616E7C',
    textAlign: 'center',
  },
  button: {
    marginTop: 24,
    paddingHorizontal: 28,
    paddingVertical: 10,
    borderRadius: 6,
    backgroundColor: '#1991FB',
  },
  buttonText: {
    fontSize: 15,
    color: '#FFFFFF',
  },
})
