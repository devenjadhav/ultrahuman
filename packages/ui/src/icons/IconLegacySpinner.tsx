import type { IconProps } from './types'

export function IconLegacySpinner({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 17 17"} fill={"currentColor"} width={size ?? "100%"} height={size ?? "100%"} {...props} aria-hidden="true" focusable="false">
      <circle cx={"189.5"} cy={"1046.5"} r={"7.5"} transform={"translate(-181 -1038)"} stroke={"currentColor"} strokeDasharray={"40"} strokeWidth={"1.25"} fill={"none"} fillRule={"evenodd"} />
    </svg>
  )
}
