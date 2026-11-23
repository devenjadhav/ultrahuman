import type { IconProps } from './types'

export function IconThreadListAddSplitIcon({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 11 11"} fill={"none"} width={size ?? "10.5"} height={size ?? "10.5"} {...props} aria-hidden="true" focusable="false">
      <path d={"M5.775 4.725H10.5V5.775H5.775V10.5H4.725V5.775H0V4.725H4.725V0H5.775V4.725Z"} />
    </svg>
  )
}
