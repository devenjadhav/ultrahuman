import type { IconProps } from './types'

export function IconAppsDocsend({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"#0061FE"} d={"M10 2C5.232 2 2 4.651 2 9.558v1.006C2 15.654 4.992 18 9.984 18c4.8 0 8.016-2.392 8.016-7.451V10h-8z"} />
      <path fill={"#1E1919"} d={"M18 10V2h-8z"} />
    </svg>
  )
}
