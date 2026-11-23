import type { IconProps } from './types'

export function IconFileDashes({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M4.5 16.25c0 .69.56 1.25 1.25 1.25H6V19h-.25A2.75 2.75 0 0 1 3 16.25V13.5h1.5zM12.5 19h-5v-1.5h5zM17 16.25A2.75 2.75 0 0 1 14.25 19H14v-1.5h.25c.69 0 1.25-.56 1.25-1.25V14H17zM17 12.5h-1.5V8H17zM4.5 12H3V7.5h1.5zM13.504 9.5h-7V8h7zM13.504 5v1.5h-7V5zM14.25 1A2.75 2.75 0 0 1 17 3.75V6.5h-1.5V3.75c0-.69-.56-1.25-1.25-1.25H14V1zM6 2.5h-.25c-.69 0-1.25.56-1.25 1.25V6H3V3.75A2.75 2.75 0 0 1 5.75 1H6zM12.5 2.5h-5V1h5z"} />
    </svg>
  )
}
