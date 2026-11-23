import type { IconProps } from './types'

export function IconAgentsFirstPartyAiRewriter({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <ellipse cx={"10"} cy={"17.5"} fill={"var(--origin-color-icon-agent-secondary)"} className={"origin-icon-first-party-ellipse"} rx={"8"} ry={"2.5"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M21.777 4.404a6.75 6.75 0 0 0-6.205-6.192 72 72 0 0 0-11.168.011 6.75 6.75 0 0 0-6.192 6.205 72 72 0 0 0 .012 11.168 6.75 6.75 0 0 0 6.204 6.192c3.716.284 7.448.284 11.168-.011a6.754 6.754 0 0 0 6.193-6.205 72 72 0 0 0-.012-11.168"} className={"origin-icon-squircle-base"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M7.001 2.966c.859-1.06 2.5-.183 2.184 1.093l-.976 3.933h4.041l.583 1.221-6.335 7.822c-.859 1.059-2.498.182-2.183-1.093l.976-3.933H1.25l-.583-1.222zM19 15h-8v-1.5h8zM19 10.5V12h-5.5v-1.5zM19 9h-4.5V7.5H19zM19 6h-8V4.5h8z"} />
    </svg>
  )
}
