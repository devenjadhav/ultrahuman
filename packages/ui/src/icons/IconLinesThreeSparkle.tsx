import type { IconProps } from './types'

export function IconLinesThreeSparkle({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M18 15.5H2V14h16zM18 10.75H2v-1.5h16zM17 1.5A2.5 2.5 0 0 0 19.5 4v1A2.5 2.5 0 0 0 17 7.5h-1A2.5 2.5 0 0 0 13.5 5V4A2.5 2.5 0 0 0 16 1.5zM11.5 6H2V4.5h9.5z"} />
    </svg>
  )
}
