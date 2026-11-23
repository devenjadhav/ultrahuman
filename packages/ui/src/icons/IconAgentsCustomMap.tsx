import type { IconProps } from './types'

export function IconAgentsCustomMap({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M10 .5A7.5 7.5 0 0 1 17.5 8c0 2.83-1.912 5.037-3.567 6.877-.862.957-1.662 1.818-2.26 2.688-.593.864-.923 1.652-.923 2.435h-1.5c0-.783-.33-1.57-.923-2.435-.598-.87-1.398-1.731-2.26-2.688C4.412 13.037 2.5 10.83 2.5 8A7.5 7.5 0 0 1 10 .5"} />
      <circle cx={"10"} cy={"8"} r={"2.5"} fill={"var(--origin-color-icon-agent-default)"} />
    </svg>
  )
}
