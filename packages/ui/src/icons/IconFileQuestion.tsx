import type { IconProps } from './types'

export function IconFileQuestion({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M14 18a1 1 0 1 1 0 2 1 1 0 0 1 0-2M14.25 1A2.75 2.75 0 0 1 17 3.75V9.5h-1.5V3.75c0-.69-.56-1.25-1.25-1.25h-8.5c-.69 0-1.25.56-1.25 1.25v12.5c0 .69.56 1.25 1.25 1.25H11V19H5.75A2.75 2.75 0 0 1 3 16.25V3.75A2.75 2.75 0 0 1 5.75 1z"} />
      <path fill={"currentColor"} d={"M14 11c1.526 0 3 1.06 3 2.633 0 .978-.6 1.891-1.418 2.405-.257.161-.48.34-.634.523-.15.18-.198.323-.198.439h-1.5c0-.575.252-1.046.547-1.4.292-.351.66-.627.988-.832.46-.29.715-.76.715-1.135 0-.506-.54-1.133-1.5-1.133s-1.5.627-1.5 1.133H11C11 12.059 12.474 11 14 11M13.504 9.5h-7V8h7zM13.504 5v1.5h-7V5z"} />
    </svg>
  )
}
