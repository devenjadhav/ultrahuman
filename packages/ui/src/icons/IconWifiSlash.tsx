import type { IconProps } from './types'

export function IconWifiSlash({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"m7.549 4.253 8.586 14.872-1.3.75-4.54-7.864a3.99 3.99 0 0 0-3.123 1.16l-1.06-1.06a5.48 5.48 0 0 1 3.327-1.583L8.11 8.225a7.96 7.96 0 0 0-3.766 2.118l-1.06-1.06a9.46 9.46 0 0 1 4.05-2.403l-1.28-2.215a11.95 11.95 0 0 0-4.538 2.85l-1.06-1.06a13.45 13.45 0 0 1 4.837-3.11L3.866.875l1.299-.75z"} />
      <path fill={"currentColor"} d={"M10 14.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M13.89 12.11l-.047.046-.112-.192q.081.07.159.146M10.59 6.522a9.46 9.46 0 0 1 6.127 2.76l-1.06 1.06A7.96 7.96 0 0 0 11.53 8.15zM8.327 2.604a13.48 13.48 0 0 1 11.219 3.85l-1.06 1.06a11.97 11.97 0 0 0-9.333-3.48z"} />
    </svg>
  )
}
