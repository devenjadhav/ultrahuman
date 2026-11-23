import type { IconProps } from './types'

export function IconNote({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M13.004 10.5h-7V9h7zM14.004 7.5h-8V6h8z"} />
      <path fill={"currentColor"} d={"M14.75 2a2.75 2.75 0 0 1 2.75 2.75v10.5A2.75 2.75 0 0 1 14.75 18h-9.5a2.75 2.75 0 0 1-2.75-2.75V4.75A2.75 2.75 0 0 1 5.25 2zM16 13.04a13.3 13.3 0 0 1-3.46 3.46h2.21c.69 0 1.25-.56 1.25-1.25zM5.25 3.5C4.56 3.5 4 4.06 4 4.75v10.5c0 .69.56 1.25 1.25 1.25h4.106A11.78 11.78 0 0 0 16 9.855V4.75c0-.69-.56-1.25-1.25-1.25z"} />
    </svg>
  )
}
