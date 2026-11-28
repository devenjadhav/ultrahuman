import { useState } from 'react'
import { Button, Dialog, Input } from '@ultrahuman/ui'
import type { EmailAddress } from '@ultrahuman/core'
import { useContactsAutocomplete } from '../../data/hooks'
import { parseRecipients, validAddress } from './model'

export function ShareDraftDialog({
  onClose,
  onShare,
}: {
  onClose: () => void
  onShare: (people: EmailAddress[]) => void
}) {
  const [value, setValue] = useState('')
  const [added, setAdded] = useState<EmailAddress[]>([])
  const contacts = useContactsAutocomplete(value)
  const typed = parseRecipients(value)
  const valid = !value.trim() || (typed.length > 0 && typed.every(validAddress))
  const share = () => {
    if (valid) onShare([...added, ...typed])
  }
  return (
    <Dialog
      title="Share Draft & Conversation"
      onClose={onClose}
      hideClose
      className="Dialog-Share-Thread"
    >
      <Input
        appearance="dialog"
        label="Add participants"
        value={value}
        placeholder="Enter name, email, or domain"
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && valid) {
            e.preventDefault()
            share()
          }
        }}
      />
      {value.trim() &&
        contacts
          .filter(
            (c) =>
              (c.email + ' ' + c.name)
                .toLowerCase()
                .includes(value.trim().toLowerCase()) &&
              !added.some((p) => p.email === c.email),
          )
          .slice(0, 5)
          .map(({ email, name }) => (
            <Button
              key={email}
              variant="ghost"
              onClick={() => {
                setAdded([...added, { email, name }])
                setValue('')
              }}
            >
              {name} &lt;{email}&gt;
            </Button>
          ))}
      {added.map((p) => (
        <Button
          key={p.email}
          variant="secondary"
          aria-label={'Remove ' + p.email}
          onClick={() => setAdded(added.filter((a) => a !== p))}
        >
          {p.name || p.email} ×
        </Button>
      ))}
      <div className="Dialog-action-container">
        <button className="Dialog-action isSecondary" onClick={onClose}>
          Cancel
        </button>
        <button
          className="Dialog-action isPrimary"
          disabled={!valid}
          onClick={share}
        >
          Share
        </button>
      </div>
    </Dialog>
  )
}
