import type { IconProps } from './types'

export function IconAgentsCustomBoomerang({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M2 4.106C2 2.943 2.943 2 4.106 2H15.25A2.75 2.75 0 0 1 18 4.75v11.145a2.106 2.106 0 0 1-4.182.353l-.962-5.63a4.25 4.25 0 0 0-3.473-3.474l-5.631-.962A2.11 2.11 0 0 1 2 4.105"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m9.78 11.28-5.25 5.25-1.06-1.06 5.25-5.25zM6.53 10.03l-3.25 3.25-1.06-1.06 3.25-3.25zM11.03 14.53l-3.247 3.25-1.06-1.06 3.247-3.25z"} />
      <circle cx={"14.5"} cy={"5.5"} r={"1.5"} fill={"var(--origin-color-icon-agent-default)"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M18 15.895a2.106 2.106 0 0 1-4.182.353L13.435 14H18zM6 6.565l-2.248-.383A2.107 2.107 0 0 1 4.106 2H6z"} />
    </svg>
  )
}
