import type { IconProps } from './types'

export function IconDialogRadioSvg({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 12 12"} fill={"none"} width={size ?? "12"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <circle cx={"6"} cy={"6"} r={"3"} fill={"#6FBEEA"} className={"selected"} />
      <circle cx={"6"} cy={"6"} r={"5.5"} stroke={"black"} strokeOpacity={"0.4"} />
    </svg>
  )
}
