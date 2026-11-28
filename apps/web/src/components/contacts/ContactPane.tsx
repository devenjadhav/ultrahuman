import { useEffect, useId, useState } from 'react'
import type { Account, Contact, Thread } from '@ultrahuman/core'
import { formatRelative } from '@ultrahuman/core/dates'
import { AccountContext, useAccounts, useMailbox, useRuntime } from '../../data/hooks'
import { navigate, useRoute } from '../../data/router'
import { Avatar } from '@ultrahuman/ui'
import { Icon } from './ContactGlyph'
import { recentThreadsQuery, useAddressContact, useContactProfile } from './profile'

import domains from './popular-domains.json'
const popularDomains = new Set(domains)

export type ContactIntent = {
  type: 'compose-to' | 'instant-intro' | 'edit-profile'
  email: string
  accountId: string
}
interface PaneProps {
  email: string
  accountId: string
  collapsed?: boolean
  onIntent?: (intent: ContactIntent) => void
}
type ExternalProps = { href: string; children: React.ReactNode }
export function ExternalLink({ href, children }: ExternalProps) {
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return null
  }
  if (!['http:', 'https:'].includes(url.protocol)) return null
  if (['twitter.com', 'www.twitter.com'].includes(url.hostname)) {
    url.hostname = 'x.com'
    url.protocol = 'https:'
  }
  return (
    <a
      href={url.href}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => {
        const native = window.NativeApi as
          | { openExternal?: (url: string) => void }
          | undefined
        if (native?.openExternal) {
          e.preventDefault()
          native.openExternal(url.href)
        }
      }}
    >
      {children}
    </a>
  )
}
export function ContactPane(props: PaneProps) {
  if (props.collapsed) return null
  return (
    <AccountContext.Provider value={props.accountId}>
      <ActiveContactPane
        key={JSON.stringify([props.accountId, props.email])}
        {...props}
      />
    </AccountContext.Provider>
  )
}
function ActiveContactPane(props: PaneProps) {
  const runtime = useRuntime()
  const data = useContactProfile(props.email)
  const accounts = useAccounts(),
    route = useRoute()
  const index = accounts.findIndex((a) => a.id === props.accountId)
  const account = accounts[index]
  return (
    <ContactPaneView
      {...props}
      {...data}
      isMe={[
        account?.email,
        ...(account?.aliases.map((a) => a.email) ?? []),
      ].some((e) => e?.toLowerCase() === props.email.toLowerCase())}
      onIntent={(intent) => {
        if (props.onIntent) return props.onIntent(intent)
        if (intent.type === 'compose-to' && account) {
          const id = crypto.randomUUID()
          runtime.modifiers.dispatchModifier({
            type: 'saveDraft',
            accountId: account.id,
            draft: {
              id,
              accountId: account.id,
              kind: 'new',
              from: { email: account.email, name: account.displayName },
              to: [{ email: props.email, name: data.contact?.name }],
              cc: [],
              bcc: [],
              subject: '',
              bodyHtml: '',
              attachments: [],
              updatedAt: Date.now(),
            },
          })
          navigate({ kind: 'compose', draftId: id })
        } else
          window.dispatchEvent(
            new CustomEvent('ultrahuman:contact-intent', { detail: intent }),
          )
      }}
      currentThread={route.kind === 'thread' ? route.threadId : undefined}
      onSearch={() => {
        if (index >= 0)
          navigate({ kind: 'search', accountIndex: index, q: data.query })
      }}
      onThread={(threadId) => {
        if (index >= 0)
          navigate({ kind: 'thread', accountIndex: index, threadId })
      }}
    />
  )
}
export function SenderProfile({
  account, onIntent, onSearch,
}: {
  account: Account
  onIntent(intent: ContactIntent): void
  onSearch(query: string): void
}) {
  const profile = useAddressContact(account.email, useMailbox(account.id))
  return (
    <ContactPaneView
      {...profile}
      accountId={account.id}
      email={account.email}
      recentThreads={[]}
      displayName={account.displayName}
      avatarUrl={account.avatarUrl}
      isMe
      onIntent={onIntent}
      onSearch={() => onSearch(recentThreadsQuery(account.email))}
    />
  )
}
export interface PaneViewProps extends PaneProps {
  contact?: Contact & {
    website?: string
    bio?: string
    aliases?: string[]
    timeZone?: string
  }
  recentThreads: Pick<Thread, 'id' | 'subject' | 'lastMessageAt'>[]
  lastInteractionAt?: number
  isMe?: boolean
  currentThread?: string
  loading?: boolean
  mailLoading?: boolean
  error?: string
  displayName?: string
  avatarUrl?: string
  onThread?: (id: string) => void
  onSearch: () => void
}
export function ContactPaneView(p: PaneViewProps) {
  const aliasesId = useId()
  const c = p.contact,
    name = p.displayName || c?.name || p.email.toLowerCase(),
    domain = p.email.split('@')[1]
  const [scrolled, setScrolled] = useState(false),
    [expanded, setExpanded] = useState(false),
    [bioOpen, setBioOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const recent = p.recentThreads
    .filter((t) => t.id !== p.currentThread)
    .slice(0, 4)
  function intent(type: ContactIntent['type']) {
    const detail = { type, email: p.email, accountId: p.accountId }
    if (p.onIntent) p.onIntent(detail)
    else
      window.dispatchEvent(
        new CustomEvent('ultrahuman:contact-intent', { detail }),
      )
  }
  function copy(value: string) {
    return (
      <button
        className="ContactCopy"
        aria-label={'Copy ' + value}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value)
            setNotice('"' + value + '" copied to clipboard.')
          } catch {
            setNotice('Unable to copy to clipboard.')
          }
        }}
      >
        <Icon name="Copy" />
      </button>
    )
  }
  const email = (
    <div className="ContactEmail">
      <button onClick={() => intent('compose-to')}>
        <bdi>{p.email}</bdi>
      </button>
      {copy(p.email)}
    </div>
  )
  const hasHeader = !!(
    c?.avatarUrl ||
    c?.location ||
    c?.bio ||
    c?.title ||
    c?.company ||
    c?.twitter ||
    c?.linkedin ||
    c?.website ||
    c?.timeZone
  )
  const aliases = c?.aliases ?? []
  const link = (
    href: string,
    label: string,
    icon: 'AppsLinkedin' | 'AppsX' | 'Globe',
  ) => (
    <ExternalLink href={href}>
      <Icon name={icon} />
      {label}
    </ExternalLink>
  )
  const website =
    c?.website ||
    (domain && !popularDomains.has(domain.toLowerCase())
      ? 'https://' + domain
      : undefined)
  return (
    <aside
      className="ContactPane"
      aria-label="Contact profile"
      hidden={p.collapsed}
    >
      <header className="ContactPane-name">
        <button onClick={p.onSearch}>
          <bdi>{name}</bdi>
        </button>
        {copy(name)}
      </header>
      <div
        className={'ContactPane-overlay' + (scrolled ? ' isScrolled' : '')}
        onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 0)}
      >
        <section className="ContactHeader">
          {(hasHeader || p.isMe) && (
            <Avatar email={p.email} name={name} src={p.avatarUrl || c?.avatarUrl} />
          )}
          <div>
            {email}
            {!!aliases.length && (
              <ul id={aliasesId} aria-label="Aliases">
                {aliases.slice(0, expanded ? undefined : 4).map((a) => (
                  <li key={a}>({a})</li>
                ))}
              </ul>
            )}
            {aliases.length > 4 && (
              <button
                aria-controls={aliasesId}
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? 'Show less' : 'Show more'}
              </button>
            )}
            {c?.location && (
              <ExternalLink
                href={
                  'https://maps.google.com/maps?q=' +
                  encodeURIComponent(c.location)
                }
              >
                {c.location.split(',')[0]}
              </ExternalLink>
            )}
          </div>
        </section>
        {p.isMe && (
          <div className="ContactPane-button-container">
            <button className="ContactPane-edit-profile-button" onClick={() => intent('edit-profile')}>
              Edit Profile
            </button>
          </div>
        )}
        {p.loading && <section role="status">Searching contacts</section>}
        {p.error && (
          <section role="status">
            Contact information could not be loaded.
          </section>
        )}
        {c?.bio && (
          <section>
            {bioOpen ? c.bio : c.bio.slice(0, 200)}
            {!bioOpen && c.bio.length > 200 && (
              <button aria-label="Expand bio" onClick={() => setBioOpen(true)}>
                …
              </button>
            )}
          </section>
        )}
        {p.isMe && (c?.title || c?.company) && (
          <section>{[c.title, c.company].filter(Boolean).join(', ')}</section>
        )}
        {c && !p.isMe && (
          <section className="ContactInsights">
            {[c.title, c.company].filter(Boolean).join(' · ')}
            {p.lastInteractionAt !== undefined && (
              <div>Last interaction {formatRelative(p.lastInteractionAt)}</div>
            )}
            <div>
              {c.sentCount} sent · {c.receivedCount} received
            </div>
            {c.timeZone && <LocalTime zone={c.timeZone} />}
          </section>
        )}
        {!p.isMe && !!recent.length && (
          <section>
            <button className="ContactSectionHeading" onClick={p.onSearch}>
              <Icon name="Envelope" />
              Mail
            </button>
            {recent.map((t) => (
              <button
                className="ContactThread"
                key={t.id}
                onClick={() => p.onThread?.(t.id)}
              >
                <span>{t.subject || '(no subject)'}</span>
                <time>{formatRelative(t.lastMessageAt)}</time>
              </button>
            ))}
          </section>
        )}
        {!p.isMe && !recent.length && p.mailLoading && (
          <section role="status">Loading mail…</section>
        )}
        <section className="ContactNetworks">
          {c?.linkedin && link(c.linkedin, 'LinkedIn', 'AppsLinkedin')}
          {website && link(website, c?.website || domain!, 'Globe')}
          {c?.twitter &&
            link(
              c.twitter.startsWith('http')
                ? c.twitter
                : 'https://x.com/' +
                    encodeURIComponent(c.twitter.replace(/^@/, '')),
              'X',
              'AppsX',
            )}
        </section>
        {!p.isMe && (
          <button onClick={() => intent('instant-intro')}>Instant Intro</button>
        )}
        <div role="status">{notice}</div>
      </div>
    </aside>
  )
}
function LocalTime({ zone }: { zone: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])
  try {
    return (
      <div>
        {new Intl.DateTimeFormat(undefined, {
          hour: 'numeric',
          minute: '2-digit',
          timeZone: zone,
          timeZoneName: 'short',
        }).format(now)}
      </div>
    )
  } catch {
    return null
  }
}
