import type { IconProps } from './types'

export function IconAppsDropboxSign({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"#0061FE"} d={"M3 8.093 10 13V6.935L3 2z"} />
      <path fill={"#1E1919"} d={"m17 2-7 4.935V13l7-4.907z"} />
      <path fill={"#0061FE"} d={"M17 11.907 10 7v6.065L17 18z"} />
      <path fill={"#1E1919"} d={"m3 18 7-4.935V7l-7 4.907z"} />
    </svg>
  )
}
