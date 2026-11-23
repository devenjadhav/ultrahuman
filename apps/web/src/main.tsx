import '@ultrahuman/ui/styles.css'
import { applyTheme } from '@ultrahuman/ui/theme'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Client } from './data/api/client'
import { preferences } from './data/preferences'
import { Runtime, notify } from './data/runtime'
import { appearance } from './shell/appearance'
import { applyPlatform, initialAccount, nativeApi } from './shell/platform'
import './shell/layout.css'

applyPlatform()
applyTheme(appearance(preferences.getState()))
const root = createRoot(document.getElementById('superhuman')!)
async function boot() {
  const fake = import.meta.env.VITE_ULTRAHUMAN_FAKE === '1'
  const native = nativeApi()
  const accountId = await initialAccount()
  const runtime = fake
    ? (await import('./data/dev/fakeServer')).fakeServer()
    : new Runtime(
        new Client(
          (await native?.getServerBaseUrl()) ||
            import.meta.env.VITE_ULTRAHUMAN_SERVER_URL ||
            'http://127.0.0.1:7777',
        ),
        undefined,
        async (event) => {
          if (
            native &&
            ((await native.getAccount())?.id !== event.accountId ||
              new URLSearchParams(location.search).has('compose'))
          )
            return
          notify(event)
        },
      )
  root.render(
    <App runtime={runtime} live={!fake} initialAccountId={accountId} />,
  )
}
void boot().catch((error) => root.render(<p role="alert">{String(error)}</p>))
