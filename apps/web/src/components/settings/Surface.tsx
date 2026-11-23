import { useEffect, useRef, useState } from 'react'
import type { Account } from '@ultrahuman/core'
import { AccountContext, useAccounts, useMailbox } from '../../data/hooks'
import { useStore } from 'zustand'
import { navigate, useRoute } from '../../data/router'
import { groups, flags, keyFor, titles, settingsLinks, tooltips } from './menu'
import { openSettings, closeSettings } from './controller'
import { settings, useSettings, palette } from './store'
import { Accounts, SignOut, AliasSettings, Signature } from './Accounts'
import { ThemePicker, ThemeBinding } from './ThemePicker'
import { native } from './theme'
import { Dialog, Toggle } from './primitives'
import { Splits, Snippets } from './Catalog'
import {
  Advanced,
  OutOfOffice,
  CalendarSettings,
  Flag,
  Notifications,
  Personalization,
  Reminders,
  Shortcuts,
} from './Preferences'
import { AddAccountOverlay, LogIn } from '../onboarding/Login'
import {
  AccountSetup,
  GettingStartedChecklist,
  Install,
  MobileDownloadDialog,
  Tutorial,
} from '../onboarding/Onboarding'
import { AutoLabels } from './AutoLabels'
import { Archive } from './Archive'
import { Icon } from './SettingsGlyph'
import './settings.css'
export function FooterSettingsMenu({ account }: { account: Account }) {
  const p = useSettings(account.id),
    nav = useRef<HTMLElement>(null)
  useEffect(() => {
    nav.current?.focus()
    localStorage.setItem('new_setting_notification', '2023-06-13-salespackUI')
    const escape = (e: KeyboardEvent) => {
      if (
        !e.defaultPrevented &&
        e.key === 'Escape' &&
        location.pathname === '/settings'
      )
        closeSettings()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])
  return (
    <nav
      ref={nav}
      tabIndex={-1}
      className="Footer-settings-menu"
      aria-label="Settings"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          closeSettings()
        }
      }}
    >
      <div className="Footer-settings-title">
        <span>Settings</span>
      </div>
      <div className="Footer-expanded">
        {groups.map(([header, rows]) => (
          <section className="Footer-section" key={header}>
            <h2 className="Footer-sectionHeader-label">
              {header}
              {header === 'Superhuman AI' && <Icon name="sparkles" />}
            </h2>
            {rows.map((label) =>
              settingsLinks[label] ? (
                <a
                  className="Footer-row"
                  key={label}
                  href={settingsLinks[label]}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => {
                    const api = native()
                    if (api) {
                      e.preventDefault()
                      void api
                        .openExternal(settingsLinks[label]!)
                        .catch(console.error)
                    }
                  }}
                >
                  <span className="Footer-label">
                    {label}
                    {label === 'Connectors' && <small>New</small>}
                  </span>
                </a>
              ) : label in flags ? (
                <Toggle
                  key={label}
                  label={label}
                  title={tooltips[label]}
                  disabled={
                    label === 'Recent Opens' &&
                    p.flags['Read Statuses'] === false
                  }
                  checked={p.flags[label] ?? flags[label]!}
                  onChange={(v) => settings.setFlag(account.id, label, v)}
                />
              ) : (
                <button
                  className="Footer-row"
                  key={label}
                  onClick={() => {
                    if (label === 'Getting Started Checklist')
                      settings.update(account.id, {
                        hiddenChecklist: undefined,
                        openedChecklist: Date.now(),
                      })
                    openSettings(keyFor(label))
                  }}
                >
                  <span className="Footer-label">
                    {label}
                    {[
                      'Connectors',
                      'Personalization',
                      'Knowledge Base',
                    ].includes(label) && (
                      <small>{label === 'Connectors' ? 'New' : 'Beta'}</small>
                    )}
                  </span>
                </button>
              ),
            )}
          </section>
        ))}
        <button
          className="Footer-signOut"
          onClick={() => openSettings('sign-out')}
        >
          Sign Out
        </button>
      </div>
    </nav>
  )
}
export function SettingsGear() {
  const route = useRoute()
  return (
    <button
      className="Footer-settings-clickable"
      aria-label="Settings"
      title="Settings"
      onClick={() =>
        route.kind === 'settings'
          ? closeSettings()
          : openSettings(
              route.kind === 'calendar' ? 'calendar-accounts' : undefined,
            )
      }
    >
      <Icon name="gear" />
      {route.kind !== 'settings' &&
        localStorage.getItem('new_setting_notification') !==
          '2023-06-13-salespackUI' && <i className="Footer-settings-badge" />}
    </button>
  )
}
function Misc({
  id,
  section,
  account,
}: {
  id: string
  section: string
  account: Account
}) {
  const p = useSettings(id)
  const select = (label: string, options: string[]) => (
    <label>
      {label}
      <select
        value={p.text[section] ?? options[0]}
        onChange={(e) => settings.setText(id, section, e.target.value)}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  )
  switch (section) {
    case 'auto-advance':
      return (
        <>
          <p>
            Choose where you go after triaging a conversation (e.g. Mark Done,
            Remind Me, Trash).
          </p>
          {select('After triaging a conversation:', [
            'go down and show the older conversation',
            'go up and show the newer conversation',
            'go back to the list of conversations',
          ])}
        </>
      )
    case 'emoji':
      return select('Choose a default skin tone for your emoji.', [
        '👋',
        '👋🏻',
        '👋🏼',
        '👋🏽',
        '👋🏾',
        '👋🏿',
      ])
    case 'redirect-to-superhuman-mail':
      return select('When I go to Gmail:', [
        'Open Gmail',
        'Redirect to Superhuman Mail',
      ])
    case 'images':
      return select('Choose which images to display.', [
        'Show all images',
        'Block all known tracking pixels',
        'Block all remote images',
      ])
    case 'auto-bcc':
    case 'instant-intro':
      return (
        <label>
          {section === 'auto-bcc'
            ? 'Automatically Bcc your sent messages.'
            : 'Do you get lots of introductions? Use Instant Intro to instantly move senders to BCC!'}
          <input
            value={p.text[section] ?? ''}
            placeholder={
              section === 'auto-bcc'
                ? 'Enter an Auto Bcc address, e.g. 123@bcc.hubspot.com'
                : 'Introduction message'
            }
            onChange={(e) => settings.setText(id, section, e.target.value)}
          />
        </label>
      )
    case 'mcp':
      return (
        <>
          <p>
            Drive Superhuman Mail from Claude, ChatGPT, or any AI tool. Then,
            you can build powerful workflows for email and calendar.
          </p>
          <h2>Connect with one-click</h2>
          <div className="Settings-listrow">Claude　 ChatGPT</div>
          <p>Not available in Ultrahuman</p>
        </>
      )
    case 'get-me-to-zero':
      return (
        <>
          <h2>Let's get you to Inbox Zero! ✨</h2>
          <p>The following messages will be saved to your Done folder:</p>
          {select('Messages older than', [
            '1 week',
            '2 weeks',
            '1 month',
            '3 months',
          ])}
          <Flag id={id} name="Keep unread messages" initial />
          <Flag id={id} name="Keep starred messages" initial />
          <button disabled title="Bulk cleanup requires the sync service">
            Let's go!
          </button>
        </>
      )
    case 'bulk-actions':
      return <p>There are no recent bulk actions.</p>
    case 'blocked-senders':
      return (
        <p>
          To block a sender, open a message from them, hit ⌘ K → Block Sender.
        </p>
      )
    case 'autocorrect':
      return (
        <>
          <p>
            Autocorrect fixes errors as you go — extra characters, missing
            characters, transposed characters, missing punctuation, incorrect
            capitalization — to name just a few.
          </p>
          <Flag id={id} name="Use Autocorrect" initial />
        </>
      )
    case 'auto-drafts':
      return (
        <>
          <Flag id={id} name="Follow-ups" />
          <p>
            Automatically draft a reply when a reminder returns and needs a
            follow-up.
          </p>
          <Flag id={id} name="Responses" />
          <p>Automatically draft a reply when a message requires a response.</p>
        </>
      )
    case 'edit-profile':
      return (
        <>
          <h2>{account.displayName}</h2>
          <p>{account.email}</p>
          <button onClick={() => openSettings('aliases')}>
            Aliases and send-as
          </button>
        </>
      )
    case 'achievements':
      return (
        <div className="achievements">
          {['Inbox Zero', 'Marked Done', 'Sent Messages'].map((t) => (
            <section key={t}>
              <strong>—</strong>
              <p>{t}</p>
            </section>
          ))}
        </div>
      )
    case 'security':
      return (
        <>
          {[
            'Single Sign-On',
            'Advanced Access & Provisioning',
            'Mobile Device Management',
            'External Recipient Indicators',
            'Bring Your Own Key (BYOK)',
            'Trust & Safety',
            'Privacy & Security Policies',
          ].map((t) => (
            <div key={t} className="Settings-listrow">
              {t}
            </div>
          ))}
          <p>Not available in Ultrahuman</p>
        </>
      )
    case 'guides':
      return (
        <button onClick={() => openSettings('tutorial')}>Start tutorial</button>
      )
    default:
      return <p>Not available in Ultrahuman</p>
  }
}
export function SettingsPanel({
  account,
  section,
  close,
}: {
  account: Account
  section: string
  close: () => void
}) {
  const id = account.id,
    accounts = useAccounts(),
    [connected, select] = useState<Account>()
  const switchTo = (a: Account) => {
    void native()
      ?.setAccount({
        id: a.id,
        email: a.email,
        color: palette[settings.account(a.id).color ?? 'thistle'],
      })
      .catch(console.error)
    navigate({
      kind: 'list',
      accountIndex: accounts.findIndex((x) => x.id === a.id),
      listId: 'inbox',
    })
  }
  if (connected)
    return (
      <>
        <ThemeBinding id={connected.id} />
        <AccountSetup account={connected} finish={() => switchTo(connected)} />
      </>
    )
  switch (section) {
    case 'login':
      return <LogIn onConnected={select} back={close} />
    case 'install':
      return <Install start={() => openSettings('login')} />
    case 'account-setup':
      return (
        <AccountSetup
          account={account}
          finish={() => openSettings('tutorial')}
        />
      )
    case 'tutorial':
      return <Tutorial finish={closeSettings} />
    case 'split-inbox':
    case 'split-inbox-library':
    case 'hide-empty-split-inboxes':
      return <Splits id={id} section={section} close={close} />
    case 'snippets':
      return <Snippets id={id} close={close} />
  }
  function content() {
    switch (section) {
      case 'accounts':
        return <Accounts account={account} />
      case 'sign-out':
        return <SignOut account={account} cancel={close} />
      case 'aliases':
        return <AliasSettings account={account} />
      case 'add-account':
        return <AddAccountOverlay onSwitch={switchTo} onConnected={select} />
      case 'theme':
        return <ThemePicker id={id} />
      case 'notifications':
        return <Notifications id={id} />
      case 'signatures':
        return <Signature account={account} />
      case 'shortcuts':
        return <Shortcuts />
      case 'reminders':
        return <Reminders id={id} />
      case 'advanced':
      case 'downloads':
      case 'about':
        return <Advanced id={id} section={section} />
      case 'calendar-accounts':
      case 'timezones':
      case 'meeting-links':
      case 'scheduling':
        return <CalendarSettings id={id} section={section} />
      case 'auto-archive':
        return <Archive id={id} close={close} />
      case 'auto-labels':
      case 'auto-label-library':
        return <AutoLabels id={id} library={section === 'auto-label-library'} />
      case 'out-of-office-reply':
        return <OutOfOffice account={account} close={close} />
      case 'personalization':
        return <Personalization id={id} close={close} />
      case 'getting-started-checklist':
        return <GettingStartedChecklist id={id} onDismiss={close} />
      case 'mobile-download':
        return <MobileDownloadDialog />
      default:
        return <Misc account={account} id={id} section={section} />
    }
  }
  return (
    <Dialog
      light={section === 'signatures' || section === 'out-of-office-reply'}
      title={titles[section] ?? 'Settings'}
      close={close}
      className={
        'Dialog-' +
        section +
        ' ' +
        ((
          {
            theme: 'ThemePicker',
            accounts: 'AccountSettingsDialog',
            notifications: 'NotificationSettings',
            'add-account': 'AddAccountOverlayDialog',
            personalization: 'Personalization-settings',
            'out-of-office-reply': 'OutOfOfficeReplyDialog',
            'mobile-download': 'Dialog-MobileDownload',
          } as Record<string, string>
        )[section] ?? '')
      }
    >
      {content()}
    </Dialog>
  )
}
// Mount in the positioned sidebar; fixed dialogs cover the mail surface.
export function SettingsSurface({ account }: { account: Account }) {
  const box = useMailbox(account.id),
    unread = useStore(box.store, (s) => s.lists.inbox?.unreadCount)
  const route = useRoute(),
    preferences = useSettings(account.id),
    section = route.kind === 'settings' ? route.parts[0] : undefined
  useEffect(() => {
    const api = native()
    if (api && unread !== undefined)
      void api
        .setBadge(
          preferences.flags.badge !== false && unread > 0 ? String(unread) : '',
        )
        .catch(console.error)
  }, [unread, preferences.flags.badge, account.id])
  useEffect(() => {
    const api = native()
    if (api)
      void api
        .setAccount({
          id: account.id,
          email: account.email,
          color: palette[preferences.color ?? 'thistle'],
        })
        .catch(console.error)
  }, [account.id, account.email, preferences.color])
  return (
    <AccountContext.Provider value={account.id}>
      <div className="uh-settings">
        <ThemeBinding id={account.id} />
        {route.kind === 'settings' && (
          <>
            {![
              'calendar-accounts',
              'meeting-links',
              'timezones',
              'scheduling',
            ].includes(section ?? '') && (
              <FooterSettingsMenu account={account} />
            )}
            {section && (
              <SettingsPanel
                key={account.id + section}
                account={account}
                section={section}
                close={() => openSettings()}
              />
            )}
          </>
        )}
      </div>
    </AccountContext.Provider>
  )
}
