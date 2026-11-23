import type { IconProps } from './types'

export function IconAgentsCustomHeart({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M14.125 2.5A4.875 4.875 0 0 1 19 7.375c0 3.22-2.385 5.212-4.408 6.821-1.058.842-2.025 1.579-2.745 2.381-.706.786-1.097 1.552-1.097 2.423h-1.5c0-.87-.391-1.637-1.097-2.423-.72-.802-1.687-1.54-2.745-2.38C3.385 12.586 1 10.595 1 7.374a4.875 4.875 0 0 1 9-2.597A4.87 4.87 0 0 1 14.125 2.5"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M15.75 7.375c0-.897-.727-1.625-1.625-1.625v-1.5c1.726 0 3.125 1.4 3.125 3.125 0 .707-.159 1.35-.454 1.954l-1.348-.658c.2-.407.302-.827.302-1.296"} />
    </svg>
  )
}
