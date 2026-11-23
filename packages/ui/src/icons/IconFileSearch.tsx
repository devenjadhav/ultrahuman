import type { IconProps } from './types'

export function IconFileSearch({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M13.25 11a3.25 3.25 0 0 1 2.363 5.477l1.24 2.148-1.298.75-1.197-2.072A3.25 3.25 0 1 1 13.25 11m0 1.5a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5"} />
      <path fill={"currentColor"} d={"M14.25 1A2.75 2.75 0 0 1 17 3.75V10h-1.5V3.75c0-.69-.56-1.25-1.25-1.25h-8.5c-.69 0-1.25.56-1.25 1.25v12.5c0 .69.56 1.25 1.25 1.25H10V19H5.75A2.75 2.75 0 0 1 3 16.25V3.75A2.75 2.75 0 0 1 5.75 1z"} />
      <path fill={"currentColor"} d={"M13.504 9.5h-7V8h7zM13.504 6.5h-7V5h7z"} />
    </svg>
  )
}
