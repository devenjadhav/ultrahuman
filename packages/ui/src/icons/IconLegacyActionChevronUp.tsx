import type { IconProps } from './types'

export function IconLegacyActionChevronUp({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"none"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <path d={"M1 11.5L7.63595 4.44931C7.83334 4.23958 8.16666 4.23958 8.36405 4.44931L15 11.5"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} />
    </svg>
  )
}
