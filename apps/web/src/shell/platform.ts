import type { NativeApi } from '../../../desktop/src/native-api'

export function nativeApi() {
  return window.NativeApi as NativeApi | undefined
}

export function applyPlatform(native = nativeApi()) {
  const root = document.documentElement
  const desktop = !!native?.isNative
  const platform = native?.platform ?? navigator.platform
  root.classList.toggle('isDesktop', desktop)
  root.classList.toggle('isBrowser', !desktop)
  root.classList.toggle('isElectronNativeWithoutBackdrop', desktop)
  root.classList.toggle('Platform-mac', /mac|darwin/i.test(platform))
  root.classList.toggle(
    'Platform-windows',
    /win/i.test(platform) && platform !== 'darwin',
  )
}

export async function initialAccount() {
  const query = new URLSearchParams(location.search)
  const native = nativeApi()
  return (
    (await native?.getAccount?.().catch(() => null))?.id ??
    query.get('accountId')
  )
}
