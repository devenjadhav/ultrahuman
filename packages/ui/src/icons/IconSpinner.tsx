import type { IconProps } from './types'

export function IconSpinner({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M10 15.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M4 12a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M16 12a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M4 5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M16 5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M10 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3"} />
    </svg>
  )
}
