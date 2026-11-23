import type { IconProps } from './types'

export function IconInterfaceApps({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} stroke={"transparent"} width={size ?? 16} height={size ?? 16} {...props} aria-hidden="true" focusable="false">
      <path stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} d={"M11.53 9.059V14M14 11.53H9.059m.5-9.53H13.5a.5.5 0 0 1 .5.5v3.941a.5.5 0 0 1-.5.5H9.559a.5.5 0 0 1-.5-.5V2.5a.5.5 0 0 1 .5-.5M2.5 2h3.941a.5.5 0 0 1 .5.5v3.941a.5.5 0 0 1-.5.5H2.5a.5.5 0 0 1-.5-.5V2.5a.5.5 0 0 1 .5-.5m0 12h3.941a.5.5 0 0 0 .5-.5V9.559a.5.5 0 0 0-.5-.5H2.5a.5.5 0 0 0-.5.5V13.5a.5.5 0 0 0 .5.5"} />
    </svg>
  )
}
