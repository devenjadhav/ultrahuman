import { useRef } from 'react'
import { DropdownSelector } from '@ultrahuman/ui'
import type { EmailAddress } from '@ultrahuman/core'
export function From({
  aliases,
  value,
  onChange,
}: {
  aliases: EmailAddress[]
  value: EmailAddress
  onChange: (a: EmailAddress) => void
}) {
  const trigger = useRef<HTMLButtonElement>(null)
  return (
    <div className="From">
      <span className="From-label" onClick={() => trigger.current?.focus()}>
        From
      </span>
      <DropdownSelector
        label="From"
        openOnFocus
        triggerRef={trigger}
        triggerProps={{ role: 'combobox', 'data-field': 'from', tabIndex: 4 }}
        value={value.email}
        options={aliases.map((a) => ({
          value: a.email,
          label: a.name || a.email,
          content: (
            <>
              <span className="ContactSelectorItem-name">{a.name}</span>
              <span className="ContactSelectorItem-email">{a.email}</span>
            </>
          ),
        }))}
        onSelect={(email) => {
          const alias = aliases.find((a) => a.email === email)
          if (alias) onChange(alias)
        }}
      />
    </div>
  )
}
