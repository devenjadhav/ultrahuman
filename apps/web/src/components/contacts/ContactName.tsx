import { useEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { Icon } from './ContactGlyph'
import { preferences } from '../../data/preferences'

const roleNames = new Set(
  'abuse accountnotify admin administrator advertising account accounts accountspayable acct action advantage affiliates alert alerts alliance alpha_uk aolwelcomeinfo amazonlocal amazonmom amazonwireless announce apparel appleid approvals apps appstore art-email associates auto autoresponse custsvcs e-ticket baby benefitscenter billing blurbs book books bot brandregistrysupport build builds bulletin bulletins buyer cameraconcierge career careers clothing coach confirm confirmation connection connections consumer consumerelectronics consumers contact contactus corpcomms corppasswordreset crier cron customercare customerservice customers customersupport serv daemon deliveries delivers delivery deliverys demon developer digests disbursement easyjettext ebulletins ejira emarketing email emailoptout endofitem english enquiries error etrade etradenotifications evcal event events express facilities feedback founders foundation gettingstarted store globaltravel group-digest group-digests gtscommunications hackday healthandbeauty healthandsafety hello help helpdesk heroku hr-people holidayparty hostmaster icommunications ihelp inbound info information ingest investigate invitation invitations invite invites invoice invoices invoicing ips ipsadmin issues itcommunications itinerary jira jirapp jobs kindle kitchen latest localdeals liaison liaisons linkedin llearn maas360 mail mailbot mailer mailer-daemon mailers marketing meditates meeting meetings member members membership merchant message messages mgm_resorts microsoft modification mydetailer newqueue news newsletter newsletters noreply no-reply nobody notice notices notification notifications notify offer offers office onlineservice operations ops order orderconfirmation orders oracle oraclewf osmigrations partner partners password passwordreset payments payroll performance pmail post postmaster posts premium primary prime primeclub solutions product_specialists promotion promotions rbs register reminder renewal renewals reply report resolution response results robot root rsvp sales sdamazon security securityteam seller service shop shopin shipping shopping shopping-express skiset sleeptight snotice schoolsec stock streaminginstruction submission subscribe subscription subscriptions summary support supplyorders swnalert system systemalert talent talentdevelopment tam-pro taskmaster team techmark terms tester toc tools tradeinmessages tradingwindows trans transport transaction transship travel ukdeliverytier unknown unsubscribe update updates upgrade vc- vendor vendorcentral verification verify voicemail webcast webmaster website welcome wiki corp winecom wordpress worldmarket workflow confirmar contato cuenta suporte financeiro notificacion pagos pedido pedidos nao-responder aktualisierung benachrichtigung benachrichtigungen bestaetigung bestellstatus bestellung bestellbestaetigung kaeufer konto kundenservice rechnungsanfrage verkaeufer versandbestaetigung affiliazione aggiornamento conferma garanzia notifica ordine ordini pagamenti rispondere verifica acheteur annulation cheques-cadeau commandes dechargement garantie vendeur academy accounting accountsreceivable administracion administration admissions agent alumni amazon analytics app applications apply appointments assistance assistant atlas autounsub beta blog board bonjour booking bookings bookkeeping bounce boxoffice bugs camp catering charter claims classroom_teachers client clientcare clients clientservices clientsupport closing club coaching collections comercial communications community compliance concierge confluence connect contacto contracts copyright core creative crm customer customer_service service support customerservices customersuccess custserv data dev developers development devops dispatch dropbox ecommerce editor editorial education eng enterprise esupport everyone expenses facebook friends frontdesk funds games github guestservices hallo health hey hiring hola home inbox influencers inquiries inquiry integration intern interns invest investor investorrelations investors investorservices itsupport klantenservice kundeservice leadership leads leasing legal listunsubscribe logistics love maintenance manager market memberservices mentors mgmt onboarding online operator outreach partnerships plans platinum podcast portfolio programs projects customer purchasing questions receivables reception records registrar registration rent rentals repairs reporting repreply request requests research reservas reservation reservations returns sayhello schedule services software solutions spamproc speakers store studio submissions success talk tech techsupport testing ticker tickets tracking traffic training trips underwriting unsub vip web weborders weddings wholesale work yourfriends'.split(
    ' ',
  ),
)

type Format =
  | 'firstname'
  | 'lastname'
  | 'fullname-for-all'
  | 'fullname-excluding-me'
  | 'first-last-initial'
export interface ContactNameProps {
  name?: string
  email: string
  isMe?: boolean
  likelyNonPerson?: boolean
  format?: Format
  exact?: boolean
  rawName?: string
  useRawName?: boolean
  shortenEmail?: boolean
  handleUnknown?: boolean
  expanded?: boolean
  messageSender?: boolean
  isExternal?: boolean
  disableTooltips?: boolean
  showHover?: boolean
  tooltipDetail?: string
  onShowContact?: (email: string) => void
}
export function displayName({
  email,
  name,
  isMe,
  format,
  likelyNonPerson,
  exact,
  rawName,
  useRawName,
  shortenEmail,
  handleUnknown = true,
}: ContactNameProps) {
  if (useRawName && rawName) name = rawName
  if (!email && !name) return handleUnknown ? 'Unknown' : ''
  if (exact) return name || email.toLowerCase()
  if (
    isMe &&
    (!format ||
      format === 'fullname-excluding-me' ||
      format === 'first-last-initial')
  )
    return 'Me'
  const full = name?.trim() || email.toLowerCase() || 'Unknown'
  const ordered = full.replace(/^([^,\s]+), (.+)$/, '$2 $1')
  if (format?.startsWith('fullname'))
    return !name && shortenEmail ? email.toLowerCase().split('@')[0]! : ordered
  const local = email.toLowerCase().split('@')[0]!
  if (!name) return shortenEmail === false ? full : local || 'Unknown'
  if (
    likelyNonPerson ||
    roleNames.has(local) ||
    /^(?:no[-_]?reply|do[-_]?not[-_]?reply|auto[-_]?(?:reply|confirm|shipping|email|mated)|expiry[-_]?notice|paper[-_]?free)/.test(
      local,
    )
  )
    return ordered
  const clean = ordered.replace(/^(Mr|Mrs|Miss|Ms)\.?\s+|^to:\s*/i, '')
  const special: Record<string, string> = {
    'Jon Jon Wesolowski': 'Jon Jon',
    'Seu Mei Fung': 'Seu Mei',
  }
  let first =
    special[clean] ??
    clean.match(/["']([^"']+)["']/)?.[1] ??
    clean.match(/^(?:Dr|The Rev|Rev|Prof|Capt|Rabbi)\.?\s+\S+/)?.[0] ??
    (clean
      .split(/[,\s()]/)
      .some((t) => ['of', 'the', '&', 'and', '+'].includes(t.toLowerCase()))
      ? clean
      : clean.split(/[,\s()]/)[0]!)
  if (first.replace('.', '').length < 2) first = clean
  const rest = ordered.split(first)[1]?.trim() || ''
  if (format === 'lastname') return rest || ordered
  return format === 'first-last-initial' && rest ? first + ' ' + rest[0] : first
}
export function ContactName(p: ContactNameProps) {
  const full = useStore(
    preferences,
    (s) =>
      (s as typeof s & { showSenderFullNames?: boolean }).showSenderFullNames,
  )
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const tooltip = useRef<ReturnType<typeof setTimeout>>()
  const [open, setOpen] = useState(false)
  const pointer = useRef({ x: 0, y: 0 })
  function clearTimers() {
    clearTimeout(timer.current)
    clearTimeout(tooltip.current)
  }
  function stop() {
    clearTimers()
    setOpen(false)
  }
  useEffect(() => {
    stop()
    return clearTimers
  }, [p.email])
  function start() {
    clearTimers()
    if (p.showHover === false) return
    let last = pointer.current
    function check() {
      const next = pointer.current
      if (Math.hypot(next.x - last.x, next.y - last.y) < 7)
        p.onShowContact?.(p.email)
      else {
        last = next
        timer.current = setTimeout(check, 100)
      }
    }
    timer.current = setTimeout(check, 100)
    if (
      !p.disableTooltips &&
      p.email.includes('@') &&
      !/Mobile|iPad/.test(navigator.userAgent)
    )
      tooltip.current = setTimeout(() => setOpen(true), 200)
  }
  const partClass = (base: string, text: string) =>
    base + (text.length > 60 ? ' ' + base + '-long' : '')
  return (
    <span
      className={'ContactName' + (p.isExternal ? ' ContactName-external' : '')}
      tabIndex={0}
      onMouseEnter={(e) => {
        pointer.current = { x: e.clientX, y: e.clientY }
        start()
      }}
      onMouseMove={(e) => {
        pointer.current = { x: e.clientX, y: e.clientY }
      }}
      onMouseLeave={stop}
      onFocus={start}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) stop()
      }}
    >
      {p.expanded ? (
        <span className="ContactName-expanded">
          {p.name && (
            <bdi className={partClass('ContactName-fullName', p.name)}>
              {p.name}
            </bdi>
          )}
          <bdi className={partClass('ContactName-email', p.email)}>
            {p.name ? ' <' + p.email + '>' : p.email || 'Unknown'}
          </bdi>
        </span>
      ) : (
        <bdi className="ContactName-collapsed">
          {displayName({
            ...p,
            format:
              p.format ??
              (p.messageSender && full ? 'fullname-excluding-me' : undefined),
          })}
        </bdi>
      )}
      {open && (
        <span role="tooltip" className="PeopleTooltip">
          {p.name}
          {p.name && ' <'}
          <a href={'mailto:' + p.email}>{p.email}</a>
          {p.name && '>'}{' '}
          <button
            aria-label="Copy"
            onClick={() =>
              void navigator.clipboard.writeText(
                p.name ? p.name + ' <' + p.email + '>' : p.email,
              )
            }
          >
            <Icon name="Copy" />
          </button>
          {p.tooltipDetail && (
            <span className="ContactName-tooltip-detail">
              {p.tooltipDetail}
            </span>
          )}
        </span>
      )}
    </span>
  )
}
