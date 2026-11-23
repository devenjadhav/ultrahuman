import type { IconProps } from './types'

export function IconArrowUpload({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M18 18.5H2V17h16zM7.618 2.875c1.059-1.833 3.704-1.833 4.763 0l3.55 6.15-1.298.75-3.551-6.15a1.3 1.3 0 0 0-.332-.377V15h-1.5V3.247a1.25 1.25 0 0 0-.333.378l-3.55 6.15-1.3-.75z"} />
    </svg>
  )
}
