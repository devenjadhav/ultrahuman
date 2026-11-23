import type { IconProps } from './types'

export function IconAppsX({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M15.232 2.4h2.577L12.18 8.833l6.622 8.754h-5.185l-4.06-5.31-4.647 5.31H2.332l6.02-6.88L2 2.4h5.316l3.671 4.853zm-.904 13.645h1.428L6.54 3.861H5.009z"} />
    </svg>
  )
}
