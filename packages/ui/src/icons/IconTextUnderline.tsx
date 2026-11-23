import type { IconProps } from './types'

export function IconTextUnderline({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M16 18.5H4V17h12zM6.5 10.5c0 .24 0 .334.004.41a3.25 3.25 0 0 0 3.087 3.086C9.666 14 9.759 14 10 14s.334 0 .41-.004a3.25 3.25 0 0 0 3.086-3.087 10 10 0 0 0 .004-.409V3H15v7.5c0 .223 0 .362-.006.483a4.75 4.75 0 0 1-4.51 4.511c-.122.006-.26.006-.484.006s-.362 0-.483-.006a4.75 4.75 0 0 1-4.511-4.51C5 10.861 5 10.723 5 10.5V3h1.5z"} />
    </svg>
  )
}
