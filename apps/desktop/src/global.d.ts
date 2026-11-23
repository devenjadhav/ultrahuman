import type { NativeApi } from './native-api'
declare global {
  interface Window {
    NativeApi: NativeApi
  }
}
