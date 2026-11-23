import type { IconProps } from './types'

export function IconAgentsFirstPartyAiGrader({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <ellipse cx={"10"} cy={"17.5"} fill={"var(--origin-color-icon-agent-secondary)"} className={"origin-icon-first-party-ellipse"} rx={"8"} ry={"2.5"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M21.777 4.404a6.75 6.75 0 0 0-6.205-6.192 72 72 0 0 0-11.168.011 6.75 6.75 0 0 0-6.192 6.205 72 72 0 0 0 .012 11.168 6.75 6.75 0 0 0 6.204 6.192c3.716.284 7.448.284 11.168-.011a6.754 6.754 0 0 0 6.193-6.205 72 72 0 0 0-.012-11.168"} className={"origin-icon-squircle-base"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m14.048 19.576-.03-.076h.227zM3.38 19.572l-.188-.072h.216z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} fillRule={"evenodd"} d={"M15.734 17h-2.678L11.9 14H5.526l-1.155 3H1.692L7.086 3h3.257zM6.49 11.5h4.449L8.713 5.726z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M16.5 2.5A2.5 2.5 0 0 0 19 5v1a2.5 2.5 0 0 0-2.5 2.5h-1A2.5 2.5 0 0 0 13 6V5a2.5 2.5 0 0 0 2.5-2.5z"} />
    </svg>
  )
}
