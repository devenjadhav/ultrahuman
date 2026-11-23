import { selectTheme } from '../shell/appearance'
export function SettingsView({
  parts,
  close,
}: {
  parts: string[]
  close(): void
}) {
  return (
    <section className="shell-page">
      <button onClick={close}>Back to mail</button>
      <h1>Settings</h1>
      {parts.length > 0 && <h2>{parts.join(' / ').replaceAll('-', ' ')}</h2>}
      <button onClick={() => selectTheme('TOGGLE_THEME')}>Switch theme</button>
    </section>
  )
}
