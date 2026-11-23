import type { IconProps } from './types'

export function IconLegacyConference({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 14 8"} width={size ?? "14"} height={size ?? "8"} {...props} aria-hidden="true" focusable="false">
      <rect width={"8.424"} height={"6.984"} x={".508"} y={".508"} stroke={"currentColor"} strokeWidth={"1.016"} rx={".838"} />
      <path stroke={"currentColor"} strokeWidth={"1.016"} d={"M12.418.99C11.403 2.003 10.863 2.798 9.444 4l2.896 2.86c.425.42 1.152.122 1.152-.471V1.452c0-.57-.67-.867-1.074-.463z"} />
    </svg>
  )
}
