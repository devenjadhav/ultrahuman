import type { IconProps } from './types'

export function IconLegacyActionChevronDown({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"none"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <path d={"M15 4.5L8.36405 11.5507C8.16666 11.7604 7.83334 11.7604 7.63595 11.5507L1 4.5"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} />
    </svg>
  )
}
