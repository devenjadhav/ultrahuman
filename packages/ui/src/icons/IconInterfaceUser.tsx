import type { IconProps } from './types'

export function IconInterfaceUser({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} stroke={"transparent"} width={size ?? 16} height={size ?? 16} {...props} aria-hidden="true" focusable="false">
      <path stroke={"currentColor"} d={"m3.714 12 2.11-.88a2.14 2.14 0 0 0 1.319-1.977M12.286 12l-2.11-.88a2.14 2.14 0 0 1-1.319-1.977M6 6.286v1.143a2 2 0 1 0 4 0V6.286a2 2 0 1 0-4 0ZM14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0Z"} />
    </svg>
  )
}
