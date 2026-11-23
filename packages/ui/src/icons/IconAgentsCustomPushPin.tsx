import type { IconProps } from './types'

export function IconAgentsCustomPushPin({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"m19.321 6.241-.75 1.299-1.3-.75-1.383 2.395c-.677 1.172-.926 1.62-1.028 2.097a3 3 0 0 0-.066.505c-.026.487.099.984.45 2.292l.405 1.518-1.78 3.083-12.99-7.5 1.78-3.083.3-.081 1.218-.327c1.307-.35 1.8-.49 2.209-.755q.214-.14.404-.31c.362-.327.626-.767 1.303-1.94L9.476 2.29 8.179 1.54l.75-1.299z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m8.025 15.305-2.25 3.898-1.298-.75 2.25-3.898zM19.32 6.242l-.75 1.299-1.3-.751-1.383 2.395c-.677 1.173-.926 1.622-1.028 2.098L6.79 6.624c.362-.326.626-.766 1.303-1.938L9.475 2.29l-1.297-.749.75-1.299z"} />
    </svg>
  )
}
