import type { IconProps } from './types'

export function IconInterfaceExternalLink({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} stroke={"transparent"} width={size ?? 16} height={size ?? 16} {...props} aria-hidden="true" focusable="false">
      <path stroke={"currentColor"} strokeLinecap={"round"} d={"M6.2 2H3.25C2.56 2 2 2.56 2 3.25v9.5c0 .69.56 1.25 1.25 1.25h9.5c.69 0 1.25-.56 1.25-1.25V9.8M8 8l6-6m0 0H9.2M14 2v4.8"} />
    </svg>
  )
}
