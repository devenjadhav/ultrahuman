import type { IconProps } from './types'

export function IconAgentsFirstPartyExplainer({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <ellipse cx={"10"} cy={"17.5"} fill={"var(--origin-color-icon-agent-secondary)"} className={"origin-icon-first-party-ellipse"} rx={"8"} ry={"2.5"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M21.777 4.404a6.75 6.75 0 0 0-6.205-6.192 72 72 0 0 0-11.168.011 6.75 6.75 0 0 0-6.192 6.205 72 72 0 0 0 .012 11.168 6.75 6.75 0 0 0 6.204 6.192c3.716.284 7.448.284 11.168-.011a6.754 6.754 0 0 0 6.193-6.205 72 72 0 0 0-.012-11.168"} className={"origin-icon-squircle-base"} />
      <path fill={"var(--origin-color-icon-agent-default)"} fillRule={"evenodd"} d={"M16 2.5a3 3 0 0 1 3 3v7.75a4.25 4.25 0 0 1-8.433.75H9.433A4.25 4.25 0 0 1 1 13.25V5.5a3 3 0 0 1 6 0V6H5v-.5a1 1 0 1 0-2 0v4.145A4.251 4.251 0 0 1 9.313 12h1.375A4.25 4.25 0 0 1 17 9.645V5.5a1 1 0 1 0-2 0V6h-2v-.5a3 3 0 0 1 3-3M5 12h.25a1.25 1.25 0 1 1 0 2.5H5V16h.25a2.75 2.75 0 1 0 0-5.5H5zm9.5-1.5V12h.25a1.25 1.25 0 1 1 0 2.5h-.25V16h.25a2.75 2.75 0 1 0 0-5.5z"} clipRule={"evenodd"} />
    </svg>
  )
}
