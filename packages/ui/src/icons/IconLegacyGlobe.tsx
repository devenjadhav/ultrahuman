import type { IconProps } from './types'

export function IconLegacyGlobe({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 14 14"} fill={"none"} width={size ?? "14"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <path d={"M13 7C13 10.3137 10.3137 13 7 13M13 7C13 3.68629 10.3137 1 7 1M13 7H1M7 13C3.68629 13 1 10.3137 1 7M7 13C5.45934 11.3823 4.6 9.23396 4.6 7C4.6 4.76604 5.45934 2.61769 7 1M7 13C8.54066 11.3823 9.4 9.23396 9.4 7C9.4 4.76604 8.54066 2.61769 7 1M1 7C1 3.68629 3.68629 1 7 1"} stroke={"currentColor"} strokeOpacity={"0.3"} strokeLinecap={"round"} strokeLinejoin={"round"} />
    </svg>
  )
}
