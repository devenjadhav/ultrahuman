import type { IconProps } from './types'

export function IconStarFill({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M8.878 1.697c.45-.93 1.798-.93 2.25 0l.041.097 1.898 4.84 5.25.29c1.129.062 1.623 1.486.72 2.215l-4.069 3.278 1.342 5.013c.301 1.125-.946 1.97-1.887 1.372l-4.42-2.819-4.421 2.819c-.94.599-2.188-.247-1.887-1.372l1.34-5.013L.969 9.139c-.904-.729-.41-2.153.72-2.215l5.25-.29 1.898-4.84z"} />
    </svg>
  )
}
