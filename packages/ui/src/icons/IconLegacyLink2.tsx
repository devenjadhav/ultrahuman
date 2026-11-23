import type { IconProps } from './types'

export function IconLegacyLink2({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 15 15"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} d={"M6.634 7.878a2.917 2.917 0 0 0 4.398.315l1.75-1.75a2.917 2.917 0 0 0-4.124-4.124l-1.004.997m1.313 3.395a2.917 2.917 0 0 0-4.398-.315l-1.75 1.75a2.917 2.917 0 0 0 4.124 4.124l.997-.997"} />
    </svg>
  )
}
