import type { IconProps } from './types'

export function IconAgentsFirstPartyAiChat({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M21.777 4.404a6.75 6.75 0 0 0-6.205-6.192 72 72 0 0 0-11.168.011 6.75 6.75 0 0 0-6.192 6.205 72 72 0 0 0 .012 11.168 6.75 6.75 0 0 0 6.204 6.192c3.716.284 7.448.284 11.168-.011a6.75 6.75 0 0 0 6.192-6.205 72 72 0 0 0-.012-11.168"} className={"origin-icon-squircle-base"} />
      <ellipse cx={"10"} cy={"17.5"} fill={"var(--origin-color-icon-agent-secondary)"} className={"origin-icon-first-party-ellipse"} rx={"8"} ry={"2.5"} />
      <path fill={"var(--origin-color-icon-agent-default)"} fillRule={"evenodd"} d={"M16.25 2.5A2.75 2.75 0 0 1 19 5.25v8A2.75 2.75 0 0 1 16.25 16H15v2.25l-1.15.634L9.283 16H3.75A2.75 2.75 0 0 1 1 13.25v-8A2.75 2.75 0 0 1 3.75 2.5zM9.5 5.75a3 3 0 0 1-3 3v1a3 3 0 0 1 3 3h1a3 3 0 0 1 3-3v-1a3 3 0 0 1-3-3z"} clipRule={"evenodd"} />
    </svg>
  )
}
