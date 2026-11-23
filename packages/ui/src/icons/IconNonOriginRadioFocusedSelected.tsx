import type { IconProps } from './types'

export function IconNonOriginRadioFocusedSelected({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 22 22"} fill={"none"} width={size ?? "22"} height={size ?? "22"} {...props} aria-hidden="true" focusable="false">
      <circle cx={"11"} cy={"11"} r={"11"} fill={"black"} fillOpacity={"0.05"} />
      <circle cx={"11"} cy={"11"} r={"3"} fill={"#6FBEEA"} className={"selected"} />
      <circle cx={"11"} cy={"11"} r={"5.5"} stroke={"black"} strokeOpacity={"0.4"} />
    </svg>
  )
}
