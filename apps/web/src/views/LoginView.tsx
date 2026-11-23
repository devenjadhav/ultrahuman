import { useState } from 'react'
import { useRuntime } from '../data/hooks'
import { nativeApi } from '../shell/platform'

export function LoginView() {
  const runtime = useRuntime()
  const [error, setError] = useState('')
  async function connect() {
    try {
      const { url } = await runtime.api.post<{ url: string }>(
        '/api/accounts/google/start',
        {},
      )
      if (nativeApi()) await nativeApi()!.openExternal(url)
      else window.location.assign(url)
    } catch (cause) {
      setError(String(cause))
    }
  }
  return (
    <main className="LogIn-Wrapper shell-page">
      <h1>Welcome to Ultrahuman</h1>
      <button onClick={connect}>Sign in with Google</button>
      {error && <p role="alert">{error}</p>}
    </main>
  )
}
