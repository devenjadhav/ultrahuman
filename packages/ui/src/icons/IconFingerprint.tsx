import type { IconProps } from './types'

export function IconFingerprint({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M13.459 5.594A5.24 5.24 0 0 1 15.5 9.75v2c0 2.54-1.15 4.812-2.953 6.324l-.963-1.15A6.73 6.73 0 0 0 14 11.75v-2c0-1.207-.57-2.282-1.459-2.969z"} />
      <path fill={"currentColor"} d={"M10.25 1.5a8.25 8.25 0 0 1 8.25 8.25V17H17V9.75a6.75 6.75 0 0 0-13.5 0V17H2V9.75a8.25 8.25 0 0 1 8.25-8.25"} />
      <path fill={"currentColor"} d={"M10.25 7.5a2.25 2.25 0 0 1 2.25 2.25v2c0 2.9-2.35 5.25-5.25 5.25H5v-1.5h2.25A3.75 3.75 0 0 0 11 11.75v-2a.75.75 0 0 0-1.5 0v2a2.25 2.25 0 0 1-4.5 0v-.25h1.5v.25a.75.75 0 0 0 1.5 0v-2a2.25 2.25 0 0 1 2.25-2.25"} />
      <path fill={"currentColor"} d={"M10.25 4.5c.505 0 .994.071 1.458.205l-.416 1.441A3.75 3.75 0 0 0 6.5 9.75V10H5v-.25c0-2.9 2.35-5.25 5.25-5.25"} />
    </svg>
  )
}
