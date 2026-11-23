import { useState } from 'react'
import type { Account } from '@ultrahuman/core'
import {
  AccountSetup,
  AddAccountOverlay,
  GettingStartedChecklist,
} from '../components/onboarding'
import { Dialog } from '../components/settings/primitives'
import { ThemeBinding } from '../components/settings/ThemePicker'
import { SettingsSurface } from '../components/settings'

export function SettingsView({
  account,
  checklist,
}: {
  account: Account
  checklist: boolean
}) {
  return (
    <>
      {checklist && (
        <div className="uh-settings">
          <GettingStartedChecklist id={account.id} />
        </div>
      )}
      <SettingsSurface account={account} />
    </>
  )
}

// A new native tab has no account. Wait for the selection before binding the tab.
export function AccountChooser({
  select,
  fallback,
}: {
  select(account: Account): void
  fallback: Account
}) {
  const [connected, setConnected] = useState<Account>()
  return (
    <div className="uh-settings">
      {connected ? (
        <>
          <ThemeBinding id={connected.id} />
          <AccountSetup account={connected} finish={() => select(connected)} />
        </>
      ) : (
        <Dialog
          title="Add an email account"
          className="AddAccountOverlayDialog"
          close={() => select(fallback)}
        >
          <AddAccountOverlay onConnected={setConnected} onSwitch={select} />
        </Dialog>
      )}
    </div>
  )
}
