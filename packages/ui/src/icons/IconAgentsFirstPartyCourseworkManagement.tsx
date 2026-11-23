import type { IconProps } from './types'

export function IconAgentsFirstPartyCourseworkManagement({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 24 24"} stroke={"transparent"} width={size ?? 24} height={size ?? 24} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M23.777 6.404A6.75 6.75 0 0 0 17.572.212 72 72 0 0 0 6.404.223 6.75 6.75 0 0 0 .212 6.428a72 72 0 0 0 .012 11.168 6.75 6.75 0 0 0 6.204 6.192c3.716.284 7.448.284 11.168-.011a6.75 6.75 0 0 0 6.192-6.205 72 72 0 0 0-.012-11.168"} className={"origin-icon-squircle-base"} />
      <ellipse cx={"12"} cy={"19.645"} fill={"var(--origin-color-icon-agent-secondary)"} className={"origin-icon-first-party-ellipse"} rx={"8"} ry={"2.5"} />
      <g fill={"var(--origin-color-icon-agent-default)"}>
        <path d={"m19.752 14.813-2.288 3.964a2 2 0 0 1-.732.733l-2.482 1.432A1.5 1.5 0 0 1 12 19.644v-2.867c0-.35.092-.696.268-1l2.289-3.964zM15.809 9.645a2 2 0 0 1 2.732-.732l1.732 1a2 2 0 0 1 .732 2.732l-.503.869-5.195-3z"} />
        <path d={"M17.57 5.93c0-.69-.56-1.25-1.25-1.25h-8c-.69 0-1.25.56-1.25 1.25v12c0 .69.56 1.25 1.25 1.25h2.18v1.5H8.32a2.75 2.75 0 0 1-2.75-2.75v-12a2.75 2.75 0 0 1 2.75-2.75h8a2.75 2.75 0 0 1 2.75 2.75v1.215h-1.5z"} />
        <path d={"M8.969 6.82v1.5h-5v-1.5zM9.02 15.11v1.5h-5v-1.5zM9.02 10.965v1.5h-5v-1.5z"} />
      </g>
    </svg>
  )
}
