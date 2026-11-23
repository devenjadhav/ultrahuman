import type { IconProps } from './types'

export function IconAgentsCustomBell({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M10 12.308a3.25 3.25 0 1 1 0 6.5 3.25 3.25 0 0 1 0-6.5M6.002 1.857l.347.664A6.25 6.25 0 0 0 3.2 6.495l-.726-.187-.727-.187a7.76 7.76 0 0 1 3.907-4.929zM14.35 1.192a7.75 7.75 0 0 1 3.904 4.93l-1.452.373a6.25 6.25 0 0 0-3.15-3.974z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M10 3.307c.67 0 1.086-.002 1.447.051a4.75 4.75 0 0 1 4 4.001c.054.36.053.784.053 1.464 0 .33 0 .457.01.573a3.25 3.25 0 0 0 .774 1.87c.076.09.164.178.394.408l.822.822v3.81h-15v-3.81l.82-.822c.231-.23.32-.319.395-.407a3.25 3.25 0 0 0 .775-1.87c.009-.117.01-.244.01-.574 0-.68-.002-1.103.051-1.464a4.75 4.75 0 0 1 4.001-4c.36-.054.778-.052 1.447-.052"} />
    </svg>
  )
}
