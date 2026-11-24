import type { Draft } from '@ultrahuman/core'

// ComposeFormCollapsedHeader, spec 05 §2.
export function DraftHeaderText({ to, cc, bcc }: Pick<Draft, 'to' | 'cc' | 'bcc'>) {
  const names = [...to, ...cc, ...bcc].map((person) => person.name || person.email)
  return (
    <span className="ComposeForm-collapsed-header-text">
      <span className="ComposeForm-draft">Draft</span>
      {names.length > 0 && ' to ' + names.slice(0, 15).join(', ') + (names.length > 15 ? '…' : '')}
    </span>
  )
}
