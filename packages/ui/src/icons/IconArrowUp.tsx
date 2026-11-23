import type { IconProps } from './types'

export function IconArrowUp({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M7.618 2.875c1.059-1.833 3.705-1.833 4.764 0l4.185 7.25-1.298.75-4.187-7.25a1.3 1.3 0 0 0-.332-.377V18.5h-1.5V3.247a1.25 1.25 0 0 0-.333.378l-4.186 7.25-1.298-.75z"} />
    </svg>
  )
}
