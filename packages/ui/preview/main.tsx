import { Avatar } from '../src/avatar'
import { useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider, type ComputedTheme } from '../src/theme'
import {
  Button,
  IconButton,
  Key,
  Keys,
  Input,
  TextArea,
  RadioOption,
  PrimaryOption,
  SecondaryOption,
  OriginAvatar,
  Toggle,
  Checkbox,
  Divider,
  Badge,
  Spinner,
  Skeleton,
} from '../src/controls'
import {
  Dropdown,
  GenericDropdown,
  DropdownSelector,
  GenericList,
} from '../src/list'
import { Dialog, ConfirmationDialog, Overlay, Tooltip } from '../src/layers'
import {
  Alert,
  Nudge,
  MessageBar,
  MessageBarProvider,
  useMessageBar,
  Notification,
} from '../src/feedback'
import { IconArrowReply } from '../src/icons/IconArrowReply'
import { IconStar } from '../src/icons/IconStar'
import { IconSearch } from '../src/icons/IconSearch'
import { IconClockSnooze } from '../src/icons/IconClockSnooze'
import { IconPaperclip } from '../src/icons/IconPaperclip'
import { IconCalendar } from '../src/icons/IconCalendar'
import { IconGear } from '../src/icons/IconGear'
import { IconSparkles } from '../src/icons/IconSparkles'
import '../src/styles/index.css'
import './preview.css'

const themes: ComputedTheme[] = ['snow', 'carbon', 'light', 'dark']
const options = [
  { value: 'inbox', label: 'Inbox', section: 'Mail' },
  { value: 'snoozed', label: 'Snoozed', section: 'Mail' },
  { value: 'done', label: 'Done', section: 'Mail' },
]
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  )
}
function Samples({ theme }: { theme: ComputedTheme }) {
  const [selection, setSelection] = useState('inbox'),
    [modal, setModal] = useState(''),
    [nudge, setNudge] = useState(true),
    [note, setNote] = useState(true)
  const toast = useMessageBar(),
    close = () => setModal('')
  const menuProps = { value: selection, onSelect: setSelection, options }
  return (
    <main className="samples">
      <header>
        <h1>{theme}</h1>
      </header>
      <Group title="Actions">
        <div className="row">
          <Button>Send</Button>
          <Button variant="secondary">Schedule</Button>
          <Button variant="ghost">Edit</Button>
          <Button variant="destructive">Delete</Button>
          <IconButton label="Star" icon={<IconStar />} />
        </div>
        <div className="row">
          <Button size="small">Small</Button>
          <Button size="large">Large</Button>
          <Button size="xlarge">Extra large</Button>
          <Button loading>Sending</Button>
        </div>
      </Group>
      <Group title="Keyboard">
        <div className="row">
          <Key variant="settingsModal">G</Key>
          <Keys variant="settingsModal" shortcut="mod+k" />
          <Keys variant="settingsModal" shortcut="g i" />
          <Tooltip content="Search" shortcut="mod+k">
            <Button variant="secondary">Tooltip</Button>
          </Tooltip>
        </div>
      </Group>
      <Group title="Mail icons">
        <div className="row">
          {[
            IconArrowReply,
            IconStar,
            IconSearch,
            IconClockSnooze,
            IconPaperclip,
            IconCalendar,
            IconGear,
            IconSparkles,
          ].map((Icon) => (
            <Icon key={Icon.name} size={20} />
          ))}
        </div>
      </Group>
      <Group title="People">
        <div className="row">
          {(['small', 'medium', 'large'] as const).map((size, i) => (
            <OriginAvatar
              key={size}
              size={size}
              name={['Alice Lee', 'Ben Noble', 'Sam Green'][i]}
            />
          ))}
          <Avatar small name="Alice Lee" fallback={{ initial: {} }} />
          <Avatar isSquare size={40} />
          <Badge>New</Badge>
        </div>
      </Group>
      <Group title="Fields">
        <Input label="Subject" placeholder="Subject" />
        <TextArea label="Message" rows={2} placeholder="Write a message…" />
        <div className="row">
          <Checkbox defaultChecked label="Notify me" />
          <Toggle label="Enabled" defaultChecked />
        </div>
        <div className="row">
          <RadioOption label="Default" name="options" defaultChecked />
          <RadioOption label="Custom" name="options" />
        </div>
      </Group>
      <Group title="Menus">
        <div className="row">
          <Dropdown {...menuProps} label="Folder" />
          <GenericDropdown {...menuProps} label="Move to" />
          <DropdownSelector {...menuProps} label="View" />
        </div>
        <GenericList {...menuProps} title="Folders" />
      </Group>
      <Divider />
      <Group title="Dialogs">
        <div className="row">
          {[
            'Dialog',
            'Confirm',
            'Overlay',
            'Alert',
            'Preview',
            'Offline',
            'Plans',
            'Origin modal',
          ].map((name) => (
            <Button
              key={name}
              variant="secondary"
              onClick={() => setModal(name)}
            >
              {name}
            </Button>
          ))}
        </div>
      </Group>
      <Group title="Feedback">
        <MessageBar color="purple" title="Draft">
          Saved
        </MessageBar>
        <Button
          size="small"
          onClick={() =>
            toast({
              children: 'Marked as done',
              onUndo: () => toast({ children: 'Moved to inbox' }),
            })
          }
        >
          Show undo toast
        </Button>
        {nudge && (
          <Nudge
            title="Default reminders"
            action={{ label: 'Dismiss', onClick: () => setNudge(false) }}
          >
            Set a reminder for your next follow-up.
          </Nudge>
        )}
        {note && (
          <Notification onClose={() => setNote(false)}>
            Message sent
          </Notification>
        )}
        <Alert
          open={modal === 'Alert'}
          onClose={close}
          title="Discard draft?"
          actions={[
            {
              label: 'Discard',
              onClick: () => toast({ children: 'Draft discarded' }),
            },
          ]}
        >
          Your changes will be lost.
        </Alert>
      </Group>
      <Group title="Loading">
        <div className="row">
          <Spinner />
          <Skeleton width={120} height={16} />
        </div>
      </Group>
      <Dialog
        open={['Dialog', 'Preview', 'Offline', 'Origin modal'].includes(modal)}
        variant={modal === 'Origin modal' ? 'origin' : 'mail'}
        offline={modal === 'Offline'}
        preview={modal === 'Preview' ? <p>Thread preview</p> : undefined}
        title="Message details"
        onClose={close}
        footer={<Button onClick={close}>Done</Button>}
      >
        <Input label="Subject" defaultValue="Quarterly report" />
      </Dialog>
      <Dialog
        open={modal === 'Plans'}
        className="UpgradeTierDialog"
        title="Plans"
        onClose={close}
      >
        <PrimaryOption
          label="Business"
          price="$40/mo"
          badge="Most popular"
          action={{ label: 'Choose Business', onClick: close }}
        >
          Team features
        </PrimaryOption>
        <SecondaryOption
          label="Starter"
          price="$30/mo"
          action={{ label: 'Current plan', disabled: true, onClick: close }}
        >
          Personal email
        </SecondaryOption>
      </Dialog>
      <ConfirmationDialog
        open={modal === 'Confirm'}
        title="Discard draft?"
        onConfirm={close}
        onClose={close}
        confirmLabel="Discard"
      >
        Your changes will be lost.
      </ConfirmationDialog>
      <Overlay open={modal === 'Overlay'} onClose={close}>
        <Button onClick={close}>Close overlay</Button>
      </Overlay>
    </main>
  )
}
function Gallery() {
  const [view, setView] = useState('all')
  return (
    <main className="gallery">
      <header>
        <h1>Ultrahuman UI</h1>
        <select
          aria-label="Preview theme"
          value={view}
          onChange={(e) => setView(e.target.value)}
        >
          <option value="all">All themes</option>
          {themes.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </header>
      <div className="frames">
        {themes
          .filter((t) => view === 'all' || t === view)
          .map((t) => (
            <iframe key={t} title={t + ' primitives'} src={'/?theme=' + t} />
          ))}
      </div>
    </main>
  )
}
const selected = themes.find(
  (t) => t === new URLSearchParams(location.search).get('theme'),
)
createRoot(document.getElementById('root')!).render(
  <ThemeProvider setting={selected ?? 'light'}>
    {selected ? (
      <MessageBarProvider>
        <Samples theme={selected} />
      </MessageBarProvider>
    ) : (
      <Gallery />
    )}
  </ThemeProvider>,
)
