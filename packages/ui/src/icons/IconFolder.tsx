import type { IconProps } from './types'

export function IconFolder({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M8.81 4.5h8.44c.966 0 1.75.784 1.75 1.75v8A2.75 2.75 0 0 1 16.25 17H3.75A2.75 2.75 0 0 1 1 14.25v-10c0-.966.784-1.75 1.75-1.75h4.06zM2.5 9v5.25c0 .69.56 1.25 1.25 1.25h12.5c.69 0 1.25-.56 1.25-1.25V9zm.25-5a.25.25 0 0 0-.25.25V7.5h15V6.25a.25.25 0 0 0-.25-.25H8.19l-2-2z"} />
    </svg>
  )
}
