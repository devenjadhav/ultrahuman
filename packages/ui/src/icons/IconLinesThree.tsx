import type { IconProps } from './types'

export function IconLinesThree({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M18 15.5H2V14h16zM18 10.75H2v-1.5h16zM18 6H2V4.5h16z"} />
    </svg>
  )
}
