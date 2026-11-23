import type { IconProps } from './types'

export function IconGGOInterfacePlus({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 24 24"} stroke={"transparent"} width={size ?? 24} height={size ?? 24} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} fillRule={"evenodd"} d={"M12 7a.5.5 0 0 1 .5.5v4h4a.5.5 0 0 1 0 1h-4v4a.5.5 0 0 1-1 0v-4h-4a.5.5 0 0 1 0-1h4v-4A.5.5 0 0 1 12 7"} clipRule={"evenodd"} />
    </svg>
  )
}
