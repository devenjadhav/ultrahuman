import type { IconProps } from './types'

export function IconCodeBlock({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"m8.875 8.196-2.75 1.588a.25.25 0 0 0 0 .433l2.75 1.588-.75 1.299-2.75-1.588c-1.166-.674-1.166-2.357 0-3.03l2.75-1.589zM14.625 8.485c1.166.674 1.166 2.357 0 3.03l-2.75 1.588-.75-1.298 2.75-1.588a.25.25 0 0 0 0-.433l-2.75-1.588.75-1.299z"} />
      <path fill={"currentColor"} d={"M16.25 3A2.75 2.75 0 0 1 19 5.75v8.5A2.75 2.75 0 0 1 16.25 17H3.75A2.75 2.75 0 0 1 1 14.25v-8.5A2.75 2.75 0 0 1 3.75 3zM3.75 4.5c-.69 0-1.25.56-1.25 1.25v8.5c0 .69.56 1.25 1.25 1.25h12.5c.69 0 1.25-.56 1.25-1.25v-8.5c0-.69-.56-1.25-1.25-1.25z"} />
    </svg>
  )
}
