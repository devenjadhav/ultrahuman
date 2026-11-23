import type { IconProps } from './types'

export function IconAgentsCustomOctopus({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M10 1c4.174 0 7.087 4.135 5.684 8.065L14.44 12.55a1.834 1.834 0 1 0 3.56.616v-.416h1.5v1.5A4.75 4.75 0 0 1 14.75 19h-9.5A4.75 4.75 0 0 1 .5 14.25v-1.5H2v.416a1.834 1.834 0 1 0 3.56-.616L4.317 9.065C2.913 5.135 5.826 1 10 1"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M10.19 15.406c1.274 0 2.321.732 3.075 1.434a4.48 4.48 0 0 0 4.747.86A4.73 4.73 0 0 1 14.75 19h-9.5a4.74 4.74 0 0 1-3.597-1.65q.09.038.176.087a4.475 4.475 0 0 0 5.284-.598c.753-.702 1.801-1.433 3.076-1.433M9 7.75a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0M13.5 7.75a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0"} />
    </svg>
  )
}
