import type { IconProps } from './types'

export function IconInterfaceToneDetector({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} stroke={"transparent"} width={size ?? 16} height={size ?? 16} {...props} aria-hidden="true" focusable="false">
      <path stroke={"currentColor"} strokeLinecap={"round"} strokeWidth={"1.176"} d={"M13 9v.953c0 .69-.56 1.25-1.25 1.25H8.113L4.753 14v-2.797H3.25c-.69 0-1.25-.56-1.25-1.25V4.25C2 3.56 2.56 3 3.25 3h3.552M8 8l1-1m4.5-1.75a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z"} />
    </svg>
  )
}
