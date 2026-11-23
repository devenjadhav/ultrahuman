import type { IconProps } from './types'

export function IconCalendarArrowUp({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M13.96 11.28a1.25 1.25 0 0 1 1.674.086l2.603 2.604-1.06 1.06-1.677-1.676V18.5H14v-5.146l-1.677 1.676-1.06-1.06 2.603-2.604z"} />
      <path fill={"currentColor"} fillRule={"evenodd"} d={"M7 3h6V1.5h1.5V3h.75A2.75 2.75 0 0 1 18 5.75V9H3.5v5.75c0 .69.56 1.25 1.25 1.25h5.75v1.5H4.75A2.75 2.75 0 0 1 2 14.75v-9A2.75 2.75 0 0 1 4.75 3h.75V1.5H7zM4.75 4.5c-.69 0-1.25.56-1.25 1.25V7.5h13V5.75c0-.69-.56-1.25-1.25-1.25h-.75V6H13V4.5H7V6H5.5V4.5z"} clipRule={"evenodd"} />
    </svg>
  )
}
