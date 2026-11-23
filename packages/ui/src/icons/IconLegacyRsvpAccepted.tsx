import type { IconProps } from './types'

export function IconLegacyRsvpAccepted({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 12 12"} fill={"none"} width={size ?? "12"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <circle cx={"6"} cy={"6"} r={"5.66667"} fill={"blue"} stroke={"blue"} strokeWidth={"0.666667"} />
      <path d={"M3.33325 6L5.11103 7.86666L8.66658 4.13333"} stroke={"red"} strokeWidth={"0.933333"} strokeLinecap={"round"} />
    </svg>
  )
}
