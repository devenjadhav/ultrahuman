import type { IconProps } from './types'

export function IconAgentsFirstPartyParaphraser({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <ellipse cx={"10"} cy={"17.5"} fill={"var(--origin-color-icon-agent-secondary)"} className={"origin-icon-first-party-ellipse"} rx={"8"} ry={"2.5"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M21.777 4.404a6.75 6.75 0 0 0-6.205-6.192 72 72 0 0 0-11.168.011 6.75 6.75 0 0 0-6.192 6.205 72 72 0 0 0 .012 11.168 6.75 6.75 0 0 0 6.204 6.192c3.716.284 7.448.284 11.168-.011a6.754 6.754 0 0 0 6.193-6.205 72 72 0 0 0-.012-11.168"} className={"origin-icon-squircle-base"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m17.752 12.668-2.288 3.965a2 2 0 0 1-.732.732l-2.482 1.433A1.5 1.5 0 0 1 10 17.499v-2.866c0-.351.092-.696.268-1l2.289-3.965zM11.768 3.232a2.5 2.5 0 0 1 0 3.536l-3.061 3.06-1.414-1.414L9.707 6H7c-.977 0-1.32.005-1.585.058a3 3 0 0 0-2.357 2.357C3.005 8.68 3 9.023 3 10s.005 1.32.058 1.585a3 3 0 0 0 2.357 2.357C5.68 13.995 6.023 14 7 14h1v2H7c-.881 0-1.468.005-1.976-.096a5 5 0 0 1-3.928-3.928C.995 11.468 1 10.88 1 10s-.005-1.468.096-1.976a5 5 0 0 1 3.928-3.928C5.532 3.995 6.12 4 7 4h2.707L7.293 1.586 8.707.172zM13.809 7.5a2 2 0 0 1 2.732-.731l1.731 1a2 2 0 0 1 .733 2.731l-.503.87-5.195-3z"} />
    </svg>
  )
}
