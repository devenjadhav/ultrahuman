import type { IconProps } from './types'

export function IconInterfaceMore({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} stroke={"transparent"} width={size ?? 16} height={size ?? 16} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M8.001 6.8a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4M12.803 6.8a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4M3.2 6.8a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4"} />
    </svg>
  )
}
