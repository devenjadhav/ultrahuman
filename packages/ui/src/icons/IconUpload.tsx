import type { IconProps } from './types'

export function IconUpload({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 20 20"} fill={"none"} width={size ?? "20"} height={size ?? "20"} {...props} aria-hidden="true" focusable="false">
      <path d={"M3 14v1.5C3 16.328 3.672 17 4.5 17h11c.828 0 1.5-.672 1.5-1.5V14M6.5 6.25 10 3m0 0 3.5 3.25M10 3v10"} stroke={"currentColor"} strokeWidth={"1.75"} strokeLinecap={"round"} strokeLinejoin={"round"} />
    </svg>
  )
}
