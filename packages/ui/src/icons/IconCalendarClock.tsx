import type { IconProps } from './types'

export function IconCalendarClock({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M15 14.5h1.5V16h-3v-3H15z"} />
      <path fill={"currentColor"} d={"M16.25 10.5A2.75 2.75 0 0 1 19 13.25v3.5a2.75 2.75 0 0 1-2.75 2.75h-3.5A2.75 2.75 0 0 1 10 16.75v-3.5a2.75 2.75 0 0 1 2.75-2.75zm-3.5 1.5c-.69 0-1.25.56-1.25 1.25v3.5c0 .69.56 1.25 1.25 1.25h3.5c.69 0 1.25-.56 1.25-1.25v-3.5c0-.69-.56-1.25-1.25-1.25z"} />
      <path fill={"currentColor"} d={"M7 3h6V1.5h1.5V3h.75A2.75 2.75 0 0 1 18 5.75V9H3.5v6.25c0 .69.56 1.25 1.25 1.25H8V18H4.75A2.75 2.75 0 0 1 2 15.25v-9.5A2.75 2.75 0 0 1 4.75 3h.75V1.5H7zM4.75 4.5c-.69 0-1.25.56-1.25 1.25V7.5h13V5.75c0-.69-.56-1.25-1.25-1.25h-.75V6H13V4.5H7V6H5.5V4.5z"} />
    </svg>
  )
}
