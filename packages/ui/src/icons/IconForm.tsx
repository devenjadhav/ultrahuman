import type { IconProps } from './types'

export function IconForm({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M14.754 11a2.75 2.75 0 0 1 2.75 2.75v.5a2.75 2.75 0 0 1-2.75 2.75h-2.5a2.75 2.75 0 0 1-2.75-2.75v-.5a2.75 2.75 0 0 1 2.75-2.75zm-2.5 1.5c-.69 0-1.25.56-1.25 1.25v.5c0 .69.56 1.25 1.25 1.25h2.5c.69 0 1.25-.56 1.25-1.25v-.5c0-.69-.56-1.25-1.25-1.25zM8 16.5H2.5V15H8zM8 12.5H2.5V11H8zM17.5 8.5h-15V7h15zM17.5 4.5h-15V3h15z"} />
    </svg>
  )
}
