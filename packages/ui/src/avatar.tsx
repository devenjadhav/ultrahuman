import { useEffect, useState } from 'react'
import { IconEnvelopeFill } from './icons/IconEnvelopeFill'
import { IconHubSpot } from './icons/IconHubSpot'
import { IconPipedrive } from './icons/IconPipedrive'
import { IconSalesforce } from './icons/IconSalesforce'
import { IconStatusBadge } from './icons/IconStatusBadge'
import { IconRsvpAccepted } from './icons/IconRsvpAccepted'
import { IconRsvpDeclined } from './icons/IconRsvpDeclined'
import { IconRsvpTentative } from './icons/IconRsvpTentative'
import { IconLegacyRsvpAccepted } from './icons/IconLegacyRsvpAccepted'
import { IconLegacyRsvpDeclined } from './icons/IconLegacyRsvpDeclined'
import { IconLegacyRsvpTentative } from './icons/IconLegacyRsvpTentative'
import { Tooltip } from './layers'
import { useTheme } from './theme'

export const accountColors = {
  thistle: '#C4BBD3',
  orchid: '#E4CDE0',
  bubblegum: '#EFCBE9',
  sea: '#B2CAE5',
  water: '#AED8EA',
  shell: '#CFDFE1',
  woods: '#AEC8CB',
  grass: '#B4E3CC',
  leaf: '#D1D6B7',
  wine: '#D8BABA',
  blush: '#EDBCB5',
  honey: '#F5D2AA',
} as const
export function avatarInitials(name?: string, email = '') {
  return (name ?? email).charAt(0).toUpperCase()
}
export function avatarColor(key: string): keyof typeof accountColors {
  let stored: string | null = null
  try {
    stored = globalThis.localStorage?.getItem(key + ':accountColor')
  } catch {
    /* Storage may be disabled by the host. */
  }
  if (stored && Object.hasOwn(accountColors, stored))
    return stored as keyof typeof accountColors
  let sum = 0
  for (let i = 0; i < key.length; i++) sum += key.charCodeAt(i)
  const colors = Object.keys(accountColors) as (keyof typeof accountColors)[]
  return colors[sum % colors.length]!
}
const crmIcons = {
  salesforce: IconSalesforce,
  hubspot: IconHubSpot,
  pipedrive: IconPipedrive,
}
const originRsvp = {
  accepted: IconRsvpAccepted,
  declined: IconRsvpDeclined,
  tentative: IconRsvpTentative,
}
const classicRsvp = {
  accepted: IconLegacyRsvpAccepted,
  declined: IconLegacyRsvpDeclined,
  tentative: IconLegacyRsvpTentative,
}
interface Initial {
  width?: number
  fontSize?: number
  fontOffsetY?: string
  textColor?: string
  backgroundColor?: string
}
export interface AvatarProps {
  name?: string
  email?: string
  src?: string
  size?: number
  small?: boolean
  isSquare?: boolean
  isComment?: boolean
  fallback?: { alwaysRender?: boolean; initial?: Initial }
  showStatusBadge?: boolean
  memberSince?: string
  crmBadgeType?: keyof typeof crmIcons
  crmProfileLink?: string
  responseStatus?: keyof typeof originRsvp | 'confirmed' | 'canceled'
}
export function Avatar({
  name,
  email = '',
  src,
  size,
  small,
  isSquare,
  isComment,
  fallback,
  showStatusBadge,
  memberSince,
  crmBadgeType,
  crmProfileLink,
  responseStatus,
}: AvatarProps) {
  const { theme } = useTheme(),
    origin = theme === 'light' || theme === 'dark'
  const [loaded, setLoaded] = useState('')
  useEffect(() => {
    setLoaded('')
    if (!src || fallback?.alwaysRender) return
    const image = new Image()
    image.onload = () => setLoaded(src)
    image.src = src
    return () => {
      image.onload = null
    }
  }, [src, fallback?.alwaysRender])
  const photo = !!src && src === loaded && !fallback?.alwaysRender
  const shape = isComment ? ' Avatar-comment' : isSquare ? ' Avatar-square' : ''
  const initial = fallback?.initial
  const width = initial?.width ?? size ?? (small ? 20 : 56)
  const dimension = size ?? initial?.width ?? (small ? 20 : 56)
  const color =
    initial?.backgroundColor ?? accountColors[avatarColor(name ?? email)]
  const status =
    responseStatus === 'confirmed'
      ? 'accepted'
      : responseStatus === 'canceled'
        ? 'declined'
        : responseStatus
  const Rsvp = status && (origin ? originRsvp : classicRsvp)[status]
  const Crm = crmBadgeType && crmIcons[crmBadgeType]
  const memberIcon = origin ? (
    <span className="StatusBadgeCircle">
      <IconEnvelopeFill size={11} />
    </span>
  ) : (
    <IconStatusBadge />
  )
  const badge = Crm ? (
    crmProfileLink ? (
      <a
        href={crmProfileLink}
        target="_blank"
        rel="noreferrer"
        aria-label={crmBadgeType}
      >
        <Crm />
      </a>
    ) : (
      <Crm />
    )
  ) : (
    memberIcon
  )
  return (
    <div
      className={'Avatar' + (small ? ' Avatar-small' : '')}
      style={{ width: dimension, height: dimension }}
      role={Crm || memberSince || showStatusBadge || Rsvp ? 'group' : 'img'}
      aria-label={name || email || undefined}
    >
      {!photo &&
        (initial ? (
          <div className="Avatar-image Avatar-fallback-initial">
            <svg
              className="Profile-icon-with-initial"
              aria-hidden="true"
              width={width}
              height={width}
              viewBox={`0 0 ${width} ${width}`}
              style={{
                shapeRendering: 'geometricPrecision',
                textRendering: 'geometricPrecision',
                fillRule: 'evenodd',
                clipRule: 'evenodd',
              }}
            >
              <g className="Icon-group">
                {isSquare || isComment ? (
                  <rect
                    width={width}
                    height={width}
                    rx={isComment ? 2 : 4}
                    fill={color}
                  />
                ) : (
                  <circle
                    className="Icon-background"
                    cx={width / 2}
                    cy={width / 2}
                    r={width / 2}
                    fill={color}
                  />
                )}
                <text
                  className="Icon-text"
                  x={width / 2}
                  y={width / 2}
                  textAnchor="middle"
                  dy={initial.fontOffsetY ?? '.355em'}
                  fontFamily='"Superhuman Adelle", sans-serif'
                  fontSize={initial.fontSize ?? 12}
                  fill={initial.textColor ?? '#000'}
                >
                  {avatarInitials(name, email)}
                </text>
              </g>
            </svg>
          </div>
        ) : (
          <div className={'Avatar-image Avatar-default-image' + shape}>
            <svg
              width="100%"
              height="100%"
              viewBox="0 0 56 56"
              aria-hidden="true"
            >
              {isSquare || isComment ? (
                <rect
                  className="Avatar-default-image-background"
                  width="56"
                  height="56"
                  rx="12"
                  fill="red"
                />
              ) : (
                <circle
                  className="Avatar-default-image-background"
                  cx="28"
                  cy="28"
                  r="28"
                  fill="red"
                />
              )}
              <g className="Avatar-default-image-body">
                <ellipse cx="28" cy="48.5" rx="21.5" ry="18.5" fill="white" />
                <circle cx="28" cy="16.5" r="8.5" fill="white" />
              </g>
            </svg>
          </div>
        ))}
      <div
        className={'Avatar-image' + shape}
        style={
          photo
            ? { backgroundImage: 'url(' + JSON.stringify(src) + ')' }
            : undefined
        }
      />
      {(Crm || memberSince || showStatusBadge) && (
        <div
          className={
            'Avatar-status-badge' +
            (photo ? '' : ' Avatar-default') +
            (Crm ? ' crm-badge-' + crmBadgeType : '')
          }
        >
          {memberSince && !Crm ? (
            <Tooltip
              content={
                'Superhuman Mail member since ' +
                new Date(memberSince).toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                }) +
                ' 🎉'
              }
            >
              {badge}
            </Tooltip>
          ) : (
            badge
          )}
        </div>
      )}
      {Rsvp && (
        <div className={'Avatar-rsvp-status Avatar-' + status}>
          <Rsvp />
        </div>
      )}
    </div>
  )
}
