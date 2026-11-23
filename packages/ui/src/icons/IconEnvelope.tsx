import type { IconProps } from './types'

export function IconEnvelope({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M19 13.75a2.75 2.75 0 0 1-2.75 2.75H3.75A2.75 2.75 0 0 1 1 13.75V3.5h18zm-7.406-1.207a2.75 2.75 0 0 1-3.188 0L2.5 8.341v5.409c0 .69.56 1.25 1.25 1.25h12.5c.69 0 1.25-.56 1.25-1.25V8.34zM2.5 6.5l6.775 4.82a1.25 1.25 0 0 0 1.45 0L17.5 6.5V5h-15z"} />
    </svg>
  )
}
