import type { IconProps } from './types'

export function IconImageText({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M12 11.5H4.5V10H12zM15.5 8.5h-11V7h11z"} />
      <path fill={"currentColor"} d={"M16.25 3.5A2.75 2.75 0 0 1 19 6.25v7.5a2.75 2.75 0 0 1-2.75 2.75H3.75A2.75 2.75 0 0 1 1 13.75v-7.5A2.75 2.75 0 0 1 3.75 3.5zM3.75 5c-.69 0-1.25.56-1.25 1.25v7.5c0 .69.56 1.25 1.25 1.25h12.5c.69 0 1.25-.56 1.25-1.25v-7.5c0-.69-.56-1.25-1.25-1.25z"} />
    </svg>
  )
}
