import type { IconProps } from './types'

export function IconLegacyAutoLabelTemplateTimeSensitive({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 24 24"} width={size ?? "24"} height={size ?? "24"} {...props} aria-hidden="true" focusable="false">
      <path d={"M4 15C4 15 5 14 8 14C11 14 13 16 16 16C19 16 20 15 20 15V3C20 3 19 4 16 4C13 4 11 2 8 2C5 2 4 3 4 3L4 22"} stroke={"currentColor"} strokeWidth={"1.3"} strokeLinecap={"round"} strokeLinejoin={"round"} />
    </svg>
  )
}
