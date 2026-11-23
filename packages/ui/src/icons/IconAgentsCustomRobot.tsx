import type { IconProps } from './types'

export function IconAgentsCustomRobot({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M0 8h2.5v1.5H0zM17.5 8H20v1.5h-2.5zM9.25.5h1.5V3h-1.5z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M2 10.5c0-2.566 0-3.849.483-4.836a4.75 4.75 0 0 1 2.18-2.181C5.652 3 6.935 3 9.5 3h1c2.566 0 3.849 0 4.836.483a4.75 4.75 0 0 1 2.181 2.18C18 6.652 18 7.935 18 10.5s0 3.849-.483 4.836a4.75 4.75 0 0 1-2.18 2.181C14.348 18 13.065 18 10.5 18h-1c-2.566 0-3.849 0-4.836-.483a4.75 4.75 0 0 1-2.181-2.18C2 14.348 2 13.065 2 10.5"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M18 13H2v-1.5h16zM7.25 7.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5M12.75 7.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5"} />
    </svg>
  )
}
