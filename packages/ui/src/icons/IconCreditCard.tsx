import type { IconProps } from './types'

export function IconCreditCard({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M16 13.5h-4V12h4z"} />
      <path fill={"currentColor"} d={"M16.25 3.5A2.75 2.75 0 0 1 19 6.25v7.5a2.75 2.75 0 0 1-2.75 2.75H3.75A2.75 2.75 0 0 1 1 13.75v-7.5A2.75 2.75 0 0 1 3.75 3.5zM2.5 13.75c0 .69.56 1.25 1.25 1.25h12.5c.69 0 1.25-.56 1.25-1.25V9h-15zM3.75 5c-.69 0-1.25.56-1.25 1.25V7.5h15V6.25c0-.69-.56-1.25-1.25-1.25z"} />
    </svg>
  )
}
