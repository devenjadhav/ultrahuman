import type { IconProps } from './types'

export function IconLogoGoMarkStandaloneMonoLight({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 32 32"} stroke={"transparent"} width={size ?? 32} height={size ?? 32} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-logo-superhuman-light)"} fillRule={"evenodd"} d={"M16.89 13.953a1.04 1.04 0 0 0-1.785 0L8.386 25.34c-.532.903.474 1.925 1.393 1.42l5.718-3.134c.31-.168.69-.168 1 0l5.719 3.134c.924.505 1.925-.517 1.398-1.42zm-.892-8.847a3.29 3.29 0 0 0-3.291 3.286 3.29 3.29 0 0 0 3.29 3.286 3.29 3.29 0 0 0 3.298-3.286 3.293 3.293 0 0 0-3.297-3.286"} clipRule={"evenodd"} />
    </svg>
  )
}
