import type { IconProps } from './types'

export function IconLegacyThreadActionsDone({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 14"} fill={"none"} width={size ?? "16"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <path d={"M1 7.56579L5.68075 11.8339C5.85771 11.9953 6.13152 11.9843 6.29509 11.8094L15 2.5"} stroke={"currentColor"} strokeLinecap={"round"} />
    </svg>
  )
}
