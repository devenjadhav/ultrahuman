import type { IconProps } from './types'

export function IconLegacyOpenLinkArrow({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 18 18"} fill={"none"} width={size ?? "18"} height={size ?? "18"} {...props} aria-hidden="true" focusable="false">
      <g opacity={"0.5"}>
        <path d={"M12 6H13V12H12V6Z"} fill={"currentColor"} />
        <path d={"M4.646 12.646L11.646 5.646L12.353 6.353L5.353 13.353L4.646 12.646Z"} fill={"currentColor"} />
        <path d={"M6 5H13V6H6V5Z"} fill={"currentColor"} />
      </g>
    </svg>
  )
}
