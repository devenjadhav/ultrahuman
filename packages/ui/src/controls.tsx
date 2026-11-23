import {
  cloneElement,
  isValidElement,
  forwardRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react'
import {
  describeSequence,
  formatKeysForDisplay,
  type Platform,
} from '@ultrahuman/core/shortcuts'
import { IconOriginAvatarSilhouette } from './icons/IconOriginAvatarSilhouette'
import { useTheme } from './theme'
import { IconLegacySpinner } from './icons/IconLegacySpinner'
import { IconCheck } from './icons/IconCheck'

function useClassic() {
  const { theme } = useTheme()
  return theme === 'snow' || theme === 'carbon'
}
export type ControlSize = 'small' | 'medium' | 'large' | 'xlarge'
const textSize = {
  small: 'xsmall',
  medium: 'small',
  large: 'medium',
  xlarge: 'large',
} as const
export function Spinner({
  size = 'medium',
  label = 'Loading',
}: {
  size?: Exclude<ControlSize, 'xlarge'>
  label?: string
}) {
  if (useClassic())
    return (
      <span role="progressbar" aria-label={label}>
        <IconLegacySpinner
          size={{ small: 16, medium: 20, large: 24 }[size]}
          style={{ animation: 'rotate-clockwise 1000ms infinite linear' }}
        />
      </span>
    )
  return (
    <span
      role="progressbar"
      aria-label={label}
      className={`origin-circular-loader-container origin-circular-loader-container-size-${size} origin-circular-loader-variant-default`}
    >
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className="origin-circular-loader-dot"
          style={{ '--origin-i': i, '--origin-angle': 60 * i } as CSSProperties}
        />
      ))}
    </span>
  )
}
export function Skeleton({
  width = '100%',
  height = 16,
  circle = false,
}: {
  width?: CSSProperties['width']
  height?: CSSProperties['height']
  circle?: boolean
}) {
  if (useClassic() && !circle)
    return (
      <div
        aria-hidden="true"
        className="Loading-skeleton"
        style={{ width, height }}
      />
    )
  return (
    <div
      aria-hidden="true"
      className={
        'origin-skeleton-item origin-skeleton-' +
        (circle ? 'circle' : 'rectangle')
      }
      style={{ width }}
    >
      <span
        className={
          'origin-skeleton-item-inner' +
          (circle ? ' origin-skeleton-item-circle' : '')
        }
        style={{ height }}
      />
    </div>
  )
}
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive' | 'tertiary'
  size?: ControlSize
  loading?: boolean
  icon?: ReactNode
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = 'primary',
      size = 'medium',
      loading,
      disabled,
      icon,
      children,
      className = '',
      ...props
    },
    ref,
  ) {
    const [pressed, setPressed] = useState(false)
    return (
      <button
        type="button"
        onPointerDown={() => setPressed(true)}
        onPointerUp={() => setPressed(false)}
        onPointerLeave={() => setPressed(false)}
        {...props}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading}
        className={`origin-button origin-button-${variant === 'destructive' ? 'critical' : variant} ${className.includes('origin-icon-button') ? '' : 'origin-button-' + size} ${className} ${disabled ? 'origin-button-disabled' : ''} ${loading ? 'origin-button-loading' : ''} ${pressed ? 'origin-button-pressed' : ''}`}
      >
        {loading && (
          <span className="origin-button-loader">
            <Spinner size="small" />
          </span>
        )}
        {isValidElement<{ className?: string }>(icon)
          ? cloneElement(icon, {
              className: 'origin-icon ' + (icon.props.className ?? ''),
            })
          : icon}
        {children != null && (
          <span
            style={{
              fontWeight: ['primary', 'ghost', 'destructive'].includes(variant)
                ? 'var(--origin-font-weight-medium)'
                : 'var(--origin-font-weight-regular)',
            }}
            className={`origin-typography origin-text origin-text-${textSize[size]} origin-button-content-${size}`}
          >
            {children}
          </span>
        )}
      </button>
    )
  },
)
export const IconButton = forwardRef<
  HTMLButtonElement,
  Omit<ButtonProps, 'children'> & { label: string }
>(function IconButton(
  { label, size = 'medium', className = '', variant = 'tertiary', ...props },
  ref,
) {
  return (
    <Button
      {...props}
      ref={ref}
      variant={variant}
      size={size}
      aria-label={label}
      className={`origin-icon-button origin-icon-button-${size} ${className}`}
    />
  )
})

export type KeyVariant =
  | 'snippetHelp'
  | 'threadStatus'
  | 'shortcutsPane'
  | 'shortcutsPane-highlighted'
  | 'labelSwitcher'
  | 'confirmAction'
  | 'settingsModal'
  | 'compose-form'
  | 'status-bar'
  | 'quick-tips-bar'
  | 'snippets-hint'
  | 'footer'
  | 'tutorial'
  | 'tutorial-bar'
  | 'alert-text'
  | 'ai-triage-summary'
  | 'smart-link'
function keyLabel(content: ReactNode) {
  if (typeof content !== 'string') return content
  if (content.toLowerCase() === 'i') return 'i'
  if (content.length === 1) return content.toUpperCase()
  return /^(?:shift|tab|enter|esc|escape)$/i.test(content)
    ? content.toLowerCase()
    : content
}
export function Key({
  children,
  pressed,
  className = '',
  variant,
}: {
  children: ReactNode
  pressed?: boolean
  className?: string
  variant?: KeyVariant
}) {
  const classes = [
    'Key',
    pressed && 'Key-pressed',
    children === 'then' && 'Key-sequence-divider',
    variant && 'Key-' + variant,
    className,
  ]
  return (
    <span className={classes.filter(Boolean).join(' ')}>
      <span className="Key-inner">{keyLabel(children)}</span>
    </span>
  )
}
export function Keys({
  shortcut,
  platform,
  variant,
}: {
  shortcut: string
  platform?: Platform
  variant?: KeyVariant
}) {
  return (
    <span
      className="KeyCode-keys"
      aria-label={describeSequence(shortcut, platform)}
    >
      {formatKeysForDisplay(shortcut, platform).map((key, i) => (
        <Key key={i} variant={variant}>
          {key}
        </Key>
      ))}
    </span>
  )
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & {
  label?: ReactNode
  size?: ControlSize
}
export const Input = forwardRef<
  HTMLInputElement,
  FieldProps & { appearance?: 'origin' | 'dialog' }
>(function Input(
  { label, size = 'medium', className = '', appearance = 'origin', ...props },
  ref,
) {
  if (appearance === 'dialog')
    return (
      <label>
        {label && <span className="Dialog-field-label">{label}</span>}
        <input {...props} ref={ref} className={'Dialog-input ' + className} />
      </label>
    )
  return (
    <label className={`origin-text-field origin-text-field-${size}`}>
      {label && <span className="origin-input-label">{label}</span>}
      <span className="origin-text-field-container">
        <input
          {...props}
          ref={ref}
          className={'origin-text-field-input ' + className}
        />
      </span>
    </label>
  )
})
export const TextArea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: ReactNode }
>(function TextArea({ label, className = '', ...props }, ref) {
  return (
    <label className="origin-text-area">
      {label && <span className="origin-input-label">{label}</span>}
      <span className="origin-text-area-container">
        <textarea
          {...props}
          ref={ref}
          className={
            'origin-text-area-input origin-text-area-resize-vertical ' +
            className
          }
        />
      </span>
    </label>
  )
})
export const Checkbox = forwardRef<
  HTMLInputElement,
  FieldProps & { indeterminate?: boolean }
>(function Checkbox(
  { label, size = 'medium', className = '', indeterminate = false, ...props },
  ref,
) {
  const classic = useClassic()
  const [focused, setFocused] = useState(false)
  if (classic && !indeterminate)
    return (
      <label>
        <input
          {...props}
          ref={ref}
          type="checkbox"
          className={className}
          style={{
            ...props.style,
            position: 'absolute',
            opacity: 0,
            width: 0,
            height: 0,
          }}
          onFocus={(e) => {
            setFocused(true)
            props.onFocus?.(e)
          }}
          onBlur={(e) => {
            setFocused(false)
            props.onBlur?.(e)
          }}
        />
        <span
          aria-hidden="true"
          className={'Checkbox' + (focused ? ' focused' : '')}
        />
        {label}
      </label>
    )
  const controlSize = size === 'small' ? 'medium' : size
  return (
    <div className={`origin-checkbox origin-checkbox-${controlSize}`}>
      <label
        className="origin-flex"
        style={{
          alignItems: 'center',
          gap: 'var(--origin-space-gap-medium)',
        }}
      >
        <input
          {...props}
          type="checkbox"
          ref={(node) => {
            if (node) node.indeterminate = indeterminate
            if (typeof ref === 'function') ref(node)
            else if (ref) ref.current = node
          }}
          className={`origin-checkbox-input origin-checkbox-input-${controlSize} ${className}`}
        />
        <span className="origin-input-label">{label}</span>
      </label>
    </div>
  )
})
const switchGeometry = {
  small: [34, 18, 7, 2, 10],
  medium: [40, 21, 8, 3, 10.5],
  large: [44, 24, 9, 3, 14],
  xlarge: [60, 32, 12, 4, 16],
} as const
export const Toggle = forwardRef<HTMLInputElement, FieldProps>(function Toggle(
  { label, size = 'medium', checked, defaultChecked, onChange, ...props },
  ref,
) {
  const [local, setLocal] = useState(!!defaultChecked)
  const selected = checked ?? local
  const classic = useClassic()
  const [focused, setFocused] = useState(false)
  const input = (
    <input
      {...props}
      data-size={size}
      type="checkbox"
      role="switch"
      ref={ref}
      className="origin-switch-input"
      checked={selected}
      onChange={(event) => {
        setLocal(event.target.checked)
        onChange?.(event)
      }}
      onFocus={(e) => {
        setFocused(true)
        props.onFocus?.(e)
      }}
      onBlur={(e) => {
        setFocused(false)
        props.onBlur?.(e)
      }}
    />
  )
  if (classic)
    return (
      <label>
        <span
          className={'SliderContainer switch' + (selected ? ' checked' : '')}
        >
          {input}
          <span
            className={
              'slider' +
              (props.disabled ? ' disabled' : '') +
              (focused ? ' keyboard-focused' : '')
            }
          />
        </span>{' '}
        {label}
      </label>
    )
  const [width, height, r, gap, rx] = switchGeometry[size]
  return (
    <label className="origin-switch" data-disabled={props.disabled}>
      <span
        data-size={size}
        className={
          'origin-switch-indicator' +
          (selected ? ' origin-switch-indicator-selected' : '')
        }
      >
        {input}
        <svg aria-hidden="true" width={width + 2} height={height + 2}>
          <rect
            x="1"
            y="1"
            width={width}
            height={height}
            rx={rx}
            className="origin-switch-container origin-switch-animation"
          />
          <g
            className="origin-switch-toggle origin-switch-animation"
            transform={`translate(${selected ? width - 2 * (r + gap) : 0})`}
          >
            <circle
              cx={r + gap + 1}
              cy={(height + 2) / 2}
              r={r}
              className="origin-switch-knob"
            />
            {selected && (
              <IconCheck
                size={r * 1.5}
                x={gap + 1 + r * 0.25}
                y={(height + 2) / 2 - r * 0.75}
                className="check"
              />
            )}
          </g>
        </svg>
      </span>
      <span className="origin-switch-label">{label}</span>
    </label>
  )
})

export type RadioOptionProps = Omit<FieldProps, 'title'> & {
  description?: ReactNode
}
export function RadioOption({
  label,
  description,
  size: _size,
  className = '',
  ...props
}: RadioOptionProps) {
  return (
    <label className="CssRadioButton">
      <input
        {...props}
        type="radio"
        className={'CssRadioButton-input ' + className}
      />
      <span>
        {label}
        {description && <small>{description}</small>}
      </span>
    </label>
  )
}
export interface PlanOptionProps {
  label: ReactNode
  price?: ReactNode
  badge?: ReactNode
  children?: ReactNode
  action?: { label: string; onClick: () => void; disabled?: boolean }
}
function PlanOption({
  kind,
  label,
  price,
  badge,
  children,
  action,
}: PlanOptionProps & { kind: 'PrimaryOption' | 'SecondaryOption' }) {
  return (
    <div className={kind}>
      <div className={kind + '-header'}>
        {badge && (
          <span className={kind + '-header-badge'}>
            <span className={kind + '-header-badge-text'}>{badge}</span>
          </span>
        )}
        <div className={kind + '-header-text'}>
          <div className={kind + '-header-title'}>{label}</div>
          {price && <div className={kind + '-header-price'}>{price}</div>}
        </div>
      </div>
      <hr />
      <div className={kind + '-body'}>{children}</div>
      {action && (
        <button
          type="button"
          className={kind + '-button'}
          disabled={action.disabled}
          onClick={action.onClick}
        >
          {action.label}
        </button>
      )}
    </div>
  )
}
export const PrimaryOption = (props: PlanOptionProps) => (
  <PlanOption {...props} kind="PrimaryOption" />
)
export const SecondaryOption = (props: PlanOptionProps) => (
  <PlanOption {...props} kind="SecondaryOption" />
)
export function Divider() {
  return <hr className="GenericList-divider" />
}
export function Badge({
  children,
  color = 'blue',
}: {
  children: ReactNode
  color?: 'red' | 'blue' | 'yellow' | 'transparent'
}) {
  return (
    <span className={'origin-badge origin-badge--' + color}>{children}</span>
  )
}

const hues = [
  'red',
  'blue',
  'green',
  'orange',
  'purple',
  'mulberry',
  'neutral',
] as const
export function originAvatarInitials(name: string) {
  const parts = name.trim().split(/\s+/)
  const initial = (s: string) => Array.from(s)[0]?.toUpperCase() ?? ''
  return (
    initial(parts[0] ?? '') + (parts.length > 1 ? initial(parts.at(-1)!) : '')
  )
}
export function originAvatarColor(name: string) {
  const seed = name.trim().toLowerCase()
  let hash = 0x811c9dc5
  for (let i = 0; i < seed.length; i++)
    hash = Math.imul(hash ^ seed.charCodeAt(i), 0x1000193)
  return hues[(hash >>> 0) % hues.length]!
}
export interface OriginAvatarProps {
  name?: string
  src?: string
  size?: number | 'small' | 'medium' | 'large'
  initials?: string
  color?: (typeof hues)[number]
  square?: boolean
}
export function OriginAvatar({
  name = '',
  src,
  size = 'large',
  initials,
  color,
  square,
}: OriginAvatarProps) {
  const [failed, setFailed] = useState<string>()
  const letters =
    initials === undefined
      ? originAvatarInitials(name)
      : Array.from(initials.trim()).slice(0, 2).join('')
  const photo = src && src !== failed
  const bucket =
    typeof size === 'number'
      ? size <= 31
        ? 'small'
        : size <= 37
          ? 'medium'
          : 'large'
      : size
  const hue = !photo && letters ? (color ?? originAvatarColor(name)) : 'neutral'
  return (
    <span
      role="img"
      aria-label={name || 'Contact'}
      className={`origin-avatar origin-avatar-${bucket} origin-avatar-${square ? 'square' : 'circle'} origin-avatar-hue-${hue} ${photo ? 'origin-avatar-has-photo' : letters ? 'origin-avatar-has-initials' : 'origin-avatar-icon-surface'}`}
      style={
        typeof size === 'number' ? { width: size, height: size } : undefined
      }
    >
      {photo ? (
        <img
          className="origin-avatar-image"
          src={src}
          alt=""
          onError={() => setFailed(src)}
        />
      ) : letters ? (
        <span
          className={`origin-avatar-initials origin-typography origin-text-${textSize[bucket]}`}
        >
          {letters}
        </span>
      ) : (
        <IconOriginAvatarSilhouette className="origin-avatar-silhouette" />
      )}
    </span>
  )
}
