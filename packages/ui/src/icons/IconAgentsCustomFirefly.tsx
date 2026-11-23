import type { IconProps } from './types'

export function IconAgentsCustomFirefly({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M14 .983c1.657 0 3 1.321 3 2.95h-1.5c0-.814-.672-1.475-1.5-1.475s-1.5.66-1.5 1.475v8.359c0 1.357-1.12 2.458-2.5 2.458s-2.5-1.1-2.5-2.458V3.933c0-.814-.672-1.475-1.5-1.475s-1.5.66-1.5 1.475H3C3 2.304 4.343.983 6 .983c1.4 0 2.572.944 2.903 2.219a2.52 2.52 0 0 1 2.193 0A2.99 2.99 0 0 1 14 .983"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M10.75 19.667h-1.5v-3.442h1.5zM15.832 16.985l-1.06 1.043-2.475-2.433 1.06-1.043zM7.701 15.593l-2.474 2.433-1.061-1.043 2.475-2.433zM12.5 5.9l6.775 3.847-.375.638c-1.295 2.206-4.141 2.979-6.4 1.757V7.375h-5v4.768c-2.258 1.22-5.104.447-6.398-1.758l-.375-.638L7.5 5.9z"} />
    </svg>
  )
}
