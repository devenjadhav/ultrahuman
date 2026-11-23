import type { IconProps } from './types'

export function IconBookOpen({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M7.5 12.5H4V11h3.5zM7.5 9.5H4V8h3.5z"} />
      <path fill={"currentColor"} d={"M16 4.5h1.25c.966 0 1.75.784 1.75 1.75v9.5a1.75 1.75 0 0 1-1.75 1.75H2.75A1.75 1.75 0 0 1 1 15.75v-9.5c0-.966.784-1.75 1.75-1.75h5a2.74 2.74 0 0 1 1.751.629 4.75 4.75 0 0 1 2.87-2.425c.701-.213 1.538-.204 2.879-.204H16zM2.75 6a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25H9V7.25C9 6.56 8.44 6 7.75 6zM16 14.5h-3.25c-.98 0-1.81.627-2.12 1.5h6.62a.25.25 0 0 0 .25-.25v-9.5a.25.25 0 0 0-.25-.25H16zM14.5 4.002c-.912.006-1.343.032-1.693.138a3.25 3.25 0 0 0-2.167 2.167c-.132.434-.14.993-.14 2.443v5a3.73 3.73 0 0 1 2.25-.75h1.75z"} />
    </svg>
  )
}
