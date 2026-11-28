import type { Draft } from '@ultrahuman/core'

// ComposeFormCollapsedHeader, spec 05 §2.
export function DraftHeaderText({
  to,
  cc,
  bcc,
  shared,
}: Pick<Draft, 'to' | 'cc' | 'bcc'> & { shared?: boolean }) {
  const names = [...to, ...cc, ...bcc].map(
    (person) => person.name || person.email,
  )
  return (
    <span className="ComposeForm-collapsed-header-text">
      <span className="ComposeForm-draft">
        {shared ? 'Shared Draft' : 'Draft'}
      </span>
      {names.length > 0 &&
        ' to ' + names.slice(0, 15).join(', ') + (names.length > 15 ? '…' : '')}
    </span>
  )
}
