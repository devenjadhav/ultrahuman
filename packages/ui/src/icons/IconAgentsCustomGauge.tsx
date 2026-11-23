import type { IconProps } from './types'

export function IconAgentsCustomGauge({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M18.5 10a8.5 8.5 0 1 0-17 0 8.5 8.5 0 0 0 17 0"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M11.415 8.586a2 2 0 0 1-2.828 2.828 4 4 0 0 1-.37-.458 28 28 0 0 1-.486-.692c-.364-.531-.8-1.19-1.22-1.83a261 261 0 0 1-1.48-2.293l-.1-.156-.026-.04-.007-.011-.001-.003 1.035-1.036.003.002.011.007.04.026.156.1a359 359 0 0 1 2.292 1.48c.64.42 1.3.856 1.832 1.22.265.182.502.348.691.486.173.126.35.261.458.37"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M15.5 10a5.5 5.5 0 1 1-11 0H3a7 7 0 1 0 7-7v1.5a5.5 5.5 0 0 1 5.5 5.5"} />
    </svg>
  )
}
