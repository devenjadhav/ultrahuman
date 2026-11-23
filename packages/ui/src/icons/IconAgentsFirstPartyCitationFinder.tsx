import type { IconProps } from './types'

export function IconAgentsFirstPartyCitationFinder({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <ellipse cx={"10"} cy={"17.5"} fill={"var(--origin-color-icon-agent-secondary)"} className={"origin-icon-first-party-ellipse"} rx={"8"} ry={"2.5"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M21.777 4.404a6.75 6.75 0 0 0-6.205-6.192 72 72 0 0 0-11.168.011 6.75 6.75 0 0 0-6.192 6.205 72 72 0 0 0 .012 11.168 6.75 6.75 0 0 0 6.204 6.192c3.716.284 7.448.284 11.168-.011a6.754 6.754 0 0 0 6.193-6.205 72 72 0 0 0-.012-11.168"} className={"origin-icon-squircle-base"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M7.751 5h.003l-.023.001-.122.008a4.743 4.743 0 0 0-1.973.632c-.865.515-1.83 1.504-2.075 3.56a3.875 3.875 0 1 1-2.06 3.43v-2.383c-.001-3.466 1.489-5.36 3.112-6.326A6.74 6.74 0 0 1 7.716 3h.033zM17.001 5h.003l-.024.001-.12.008a4.743 4.743 0 0 0-1.973.632c-.866.515-1.83 1.504-2.076 3.56a3.875 3.875 0 1 1-2.06 3.43v-2.383c-.001-3.466 1.489-5.36 3.112-6.326A6.74 6.74 0 0 1 16.966 3h.033z"} />
    </svg>
  )
}
