import type { IconProps } from './types'

export function IconAgentsFirstPartyKnowledgeChecker({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <ellipse cx={"10"} cy={"17.5"} fill={"var(--origin-color-icon-agent-secondary)"} className={"origin-icon-first-party-ellipse"} rx={"8"} ry={"2.5"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M21.777 4.404a6.75 6.75 0 0 0-6.205-6.192 72 72 0 0 0-11.168.011 6.75 6.75 0 0 0-6.192 6.205 72 72 0 0 0 .012 11.168 6.75 6.75 0 0 0 6.204 6.192c3.716.284 7.448.284 11.168-.011a6.754 6.754 0 0 0 6.193-6.205 72 72 0 0 0-.012-11.168"} className={"origin-icon-squircle-base"} />
      <path fill={"var(--origin-color-icon-agent-default)"} fillRule={"evenodd"} d={"M10 1a9 9 0 1 1 0 18 9 9 0 0 1 0-18m0 1.5a7.5 7.5 0 1 0 7.5 7.5H16a6 6 0 1 1-6-6zm-.75 8.44L7.53 9.22l-1.06 1.06 2.215 2.216h1.13L14.53 7.78l-1.06-1.06z"} clipRule={"evenodd"} />
    </svg>
  )
}
