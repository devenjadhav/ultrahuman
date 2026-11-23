import type { IconProps } from './types'

export function IconAgentsFirstPartyReaderReactions({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <ellipse cx={"10"} cy={"17.5"} fill={"var(--origin-color-icon-agent-secondary)"} className={"origin-icon-first-party-ellipse"} rx={"8"} ry={"2.5"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M21.777 4.404a6.75 6.75 0 0 0-6.205-6.192 72 72 0 0 0-11.168.011 6.75 6.75 0 0 0-6.192 6.205 72 72 0 0 0 .012 11.168 6.75 6.75 0 0 0 6.204 6.192c3.716.284 7.448.284 11.168-.011a6.754 6.754 0 0 0 6.193-6.205 72 72 0 0 0-.012-11.168"} className={"origin-icon-squircle-base"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M17.707 5.58A1.25 1.25 0 0 1 19 6.83v7.477a1.25 1.25 0 0 1-1.1 1.24l-4.584.556a2.92 2.92 0 0 0-2.553 2.624L10.75 19h-1.5l-.013-.274a2.93 2.93 0 0 0-2.555-2.635l-4.337-.542a1.25 1.25 0 0 1-1.095-1.24V6.833a1.25 1.25 0 0 1 1.44-1.235l4.228.65A2.75 2.75 0 0 1 9.25 8.966V14.5h1.5V8.976a2.75 2.75 0 0 1 2.347-2.721l4.47-.662z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M10 1a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5"} />
    </svg>
  )
}
