import type { IconProps } from './types'

export function IconSave({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} fillRule={"evenodd"} d={"M15.25 2.5A2.75 2.75 0 0 1 18 5.25v9.5a2.75 2.75 0 0 1-2.75 2.75H4.75A2.75 2.75 0 0 1 2 14.75v-9.5A2.75 2.75 0 0 1 4.75 2.5zM4.75 4c-.69 0-1.25.56-1.25 1.25v9.5c0 .69.56 1.25 1.25 1.25h.75v-6h9v6h.75c.69 0 1.25-.56 1.25-1.25v-9.5c0-.69-.56-1.25-1.25-1.25h-.75v3.25h-9V4zM7 16h6v-4.5H7zM7 5.75h6V4H7z"} clipRule={"evenodd"} />
    </svg>
  )
}
