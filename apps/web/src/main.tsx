import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Client } from './data/api/client'
import { Runtime } from './data/runtime'
const root = createRoot(document.getElementById('superhuman')!)
async function boot() {
  const fake = import.meta.env.VITE_ULTRAHUMAN_FAKE === '1'
  const runtime = fake
    ? (await import('./data/dev/fakeServer')).fakeServer()
    : new Runtime(
        new Client(
          (await window.NativeApi?.getServerBaseUrl()) ||
            import.meta.env.VITE_ULTRAHUMAN_SERVER_URL ||
            'http://127.0.0.1:7777',
        ),
      )
  root.render(<App runtime={runtime} live={!fake} />)
}
void boot().catch((e) => root.render(<p role="alert">{String(e)}</p>))
