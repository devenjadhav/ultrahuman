import type { IconProps } from './types'

export function IconCalendar({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M7 3h6V1.5h1.5V3h.75A2.75 2.75 0 0 1 18 5.75v9a2.75 2.75 0 0 1-2.75 2.75H4.75A2.75 2.75 0 0 1 2 14.75v-9A2.75 2.75 0 0 1 4.75 3h.75V1.5H7zM3.5 14.75c0 .69.56 1.25 1.25 1.25h5.106A11.78 11.78 0 0 0 16.5 9.355V9h-13zm13-2.21A13.3 13.3 0 0 1 13.04 16h2.21c.69 0 1.25-.56 1.25-1.25zM4.75 4.5c-.69 0-1.25.56-1.25 1.25V7.5h13V5.75c0-.69-.56-1.25-1.25-1.25h-.75V6H13V4.5H7V6H5.5V4.5z"} />
    </svg>
  )
}
