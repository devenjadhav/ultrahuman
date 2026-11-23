import type { IconProps } from './types'

export function IconInterfaceDownload({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} stroke={"transparent"} width={size ?? 16} height={size ?? 16} {...props} aria-hidden="true" focusable="false">
      <path stroke={"currentColor"} strokeLinecap={"round"} d={"M2.5 11.474v1.276c0 .69.56 1.25 1.25 1.25h8.5c.69 0 1.25-.56 1.25-1.25v-1.276M5.25 8 8 10.842m0 0L10.75 8M8 10.842V2"} />
    </svg>
  )
}
