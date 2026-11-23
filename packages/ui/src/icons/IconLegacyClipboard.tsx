import type { IconProps } from './types'

export function IconLegacyClipboard({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 11 14"} fill={"currentColor"} width={size ?? "11"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} fillRule={"evenodd"} d={"M6 4.847v.017h.017l1.03 1H5V3.878l1 .97zm1.453.017l1.031 1 .516.5V11h1V4.864H7.453zM9 12v2H0V2h2V0h4.5l.5.485 3.484 3.379.516.5V12H9zM3 2V1h3v2.455l-1-.97L4.5 2H3zm4-.122l2.048 1.986H7V1.878zM4 6.364v.5h4V13H1V3h3v3.364z"} />
    </svg>
  )
}
