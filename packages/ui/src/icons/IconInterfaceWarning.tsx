import type { IconProps } from './types'

export function IconInterfaceWarning({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} stroke={"transparent"} width={size ?? 16} height={size ?? 16} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} fillRule={"evenodd"} d={"M6.94 2.629a1.21 1.21 0 0 1 2.12 0l4.774 8.485c.472.838-.118 1.886-1.06 1.886H3.226c-.943 0-1.533-1.048-1.061-1.886zM8 5a.75.75 0 0 1 .75.75v2.5a.75.75 0 0 1-1.5 0v-2.5A.75.75 0 0 1 8 5m0 6.5A.75.75 0 1 0 8 10a.75.75 0 0 0 0 1.5"} clipRule={"evenodd"} />
    </svg>
  )
}
