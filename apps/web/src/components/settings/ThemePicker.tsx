import { useEffect } from 'react'
import { settings, useSettings } from './store'
import {
  applyTheme,
  choices,
  matrix,
  type Appearance,
  type Style,
} from './theme'
import { Icon } from './icons'
import { settingsIntents } from './controller'
export function ThemeBinding({ id }: { id: string }) {
  useSettings(id)
  const theme = settings.theme(id)
  useEffect(() => {
    const apply = () => applyTheme(theme)
    apply()
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    media?.addEventListener('change', apply)
    const off = settingsIntents.subscribe((intent) => {
      if (intent.type === 'toggleTheme') {
        const [style] = choices(theme)
        settings.update(id, {
          theme:
            matrix[style][
              document.body.dataset.originMode === 'dark' ? 'light' : 'dark'
            ],
        })
      }
    })
    return () => {
      media?.removeEventListener('change', apply)
      off()
    }
  }, [id, theme])
  return null
}
export function ThemePicker({ id }: { id: string }) {
  useSettings(id)
  const [style, appearance] = choices(settings.theme(id))
  function group(
    title: string,
    options: readonly (readonly [Appearance | Style, string])[],
  ) {
    return (
      <div role="group" aria-label={title} className="ThemePicker-column">
        <h2>{title}</h2>
        {options.map(([key, label]) => (
          <label
            className={'ThemePicker-Label ' + (title === 'Style' ? key : style)}
            key={key}
          >
            <input
              type="radio"
              name={title}
              checked={key === appearance || key === style}
              onChange={() =>
                settings.update(id, {
                  theme:
                    title === 'Style'
                      ? matrix[key as Style][appearance]
                      : matrix[style][key as Appearance],
                })
              }
            />
            {title === 'Style' ? (
              <i className={'ThemePicker-' + key + '-icon'}>
                <Icon name={key as Style} />
              </i>
            ) : (
              <Icon name={key as Appearance} />
            )}
            <span>{label}</span>
          </label>
        ))}
      </div>
    )
  }
  return (
    <div className="ThemePicker">
      {group('Appearance', [
        ['auto', 'Match System'],
        ['light', 'Light'],
        ['dark', 'Dark'],
      ])}
      {group('Style', [
        ['superhuman', 'Superhuman'],
        ['classic', 'Classic'],
      ])}
    </div>
  )
}
