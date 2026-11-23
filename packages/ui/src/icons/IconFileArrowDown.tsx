import type { IconProps } from './types'

export function IconFileArrowDown({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"m15.75 17.147 1.677-1.677 1.06 1.06-2.603 2.604a1.25 1.25 0 0 1-1.673.086l-.095-.086-2.603-2.604 1.06-1.06 1.677 1.676V12h1.5z"} />
      <path fill={"currentColor"} d={"M14.25 1A2.75 2.75 0 0 1 17 3.75V10h-1.5V3.75c0-.69-.56-1.25-1.25-1.25h-8.5c-.69 0-1.25.56-1.25 1.25v12.5c0 .69.56 1.25 1.25 1.25H9.5V19H5.75A2.75 2.75 0 0 1 3 16.25V3.75A2.75 2.75 0 0 1 5.75 1z"} />
      <path fill={"currentColor"} d={"M13.504 9.5h-7V8h7zM13.504 6.5h-7V5h7z"} />
    </svg>
  )
}
