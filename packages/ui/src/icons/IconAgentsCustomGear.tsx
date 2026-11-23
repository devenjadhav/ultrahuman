import type { IconProps } from './types'

export function IconAgentsCustomGear({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M10.983 1a1.75 1.75 0 0 1 1.69 1.299l.372 1.397q.465.226.889.514l1.401-.376a1.75 1.75 0 0 1 1.97.815l.981 1.7a1.75 1.75 0 0 1-.28 2.115L16.98 9.486q.02.252.022.514c0 .173-.01.343-.022.51l1.028 1.025a1.75 1.75 0 0 1 .347 1.984l-.069.13-.981 1.7a1.75 1.75 0 0 1-1.97.816h-.001l-1.4-.379q-.441.302-.927.534l-.338 1.354A1.75 1.75 0 0 1 10.971 19H9.032a1.75 1.75 0 0 1-1.697-1.325l-.34-1.356a7 7 0 0 1-.963-.557l-1.343.384a1.75 1.75 0 0 1-1.997-.806l-.97-1.679a1.75 1.75 0 0 1 .3-2.133l1.003-.971a7 7 0 0 1 0-1.114l-1.003-.97a1.75 1.75 0 0 1-.3-2.133l.97-1.679.08-.126a1.75 1.75 0 0 1 1.917-.682l1.342.384q.439-.304.923-.54L7.328 2.3l.044-.14A1.75 1.75 0 0 1 9.02 1z"} />
      <circle cx={"10"} cy={"10"} r={"3.5"} fill={"var(--origin-color-icon-agent-default)"} />
    </svg>
  )
}
