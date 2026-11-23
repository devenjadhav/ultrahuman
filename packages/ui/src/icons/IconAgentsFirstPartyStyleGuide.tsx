import type { IconProps } from './types'

export function IconAgentsFirstPartyStyleGuide({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <ellipse cx={"10"} cy={"17.5"} fill={"var(--origin-color-icon-agent-secondary)"} className={"origin-icon-first-party-ellipse"} rx={"8"} ry={"2.5"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M21.777 4.404a6.75 6.75 0 0 0-6.205-6.192 72 72 0 0 0-11.168.011 6.75 6.75 0 0 0-6.192 6.205 72 72 0 0 0 .012 11.168 6.75 6.75 0 0 0 6.204 6.192c3.716.284 7.448.284 11.168-.011a6.754 6.754 0 0 0 6.193-6.205 72 72 0 0 0-.012-11.168"} className={"origin-icon-squircle-base"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M11.16 9.5H8.842L10 6.707z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} fillRule={"evenodd"} d={"M17 16H5.25a.75.75 0 0 0 0 1.5H17V19H5.25A2.25 2.25 0 0 1 3 16.75V3.25A2.25 2.25 0 0 1 5.25 1H17zM9.292 4.5l-3.317 8h1.624L8.22 11h3.56l.622 1.5h1.622l-3.316-8z"} clipRule={"evenodd"} />
    </svg>
  )
}
