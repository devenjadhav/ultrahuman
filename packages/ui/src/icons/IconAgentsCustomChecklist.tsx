import type { IconProps } from './types'

export function IconAgentsCustomChecklist({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M18.64 15.765h-9v-1.5h9zM18.64 11.015h-9v-1.5h9zM18.64 6.265h-9v-1.5h9z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m7.67 12.295-3.47 3.47H3.08l-1.72-1.72 1.06-1.06 1.22 1.22 2.97-2.97zM7.67 5.295 4.2 8.765H3.08l-1.72-1.72 1.06-1.06 1.22 1.22 2.97-2.97z"} />
    </svg>
  )
}
