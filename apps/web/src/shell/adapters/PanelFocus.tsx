import { useLayoutEffect } from 'react'
import { useModalFocus } from '@ultrahuman/ui'
export function PanelFocus({ panel }: { panel: HTMLDivElement }) {
  useLayoutEffect(() => {
    Object.assign(ref, { current: panel })
  }, [panel])
  const ref = useModalFocus(
    true,
    () => {
      if (panel.matches('.ShortcutsHelp'))
        panel.querySelector<HTMLButtonElement>('.ShortcutsHelp-close')?.click()
      else
        panel
          .querySelector<HTMLInputElement>('input')
          ?.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: 'Escape',
              bubbles: true,
              cancelable: true,
            }),
          )
    },
    panel,
  )
  return null
}
