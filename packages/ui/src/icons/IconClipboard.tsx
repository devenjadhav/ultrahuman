import type { IconProps } from './types'

export function IconClipboard({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M13.5 12.5h-7V11h7zM13.5 9.5h-7V8h7z"} />
      <path fill={"currentColor"} d={"M11.25.5c1.166 0 2.16.726 2.56 1.75h.44A2.75 2.75 0 0 1 17 5v11.25A2.75 2.75 0 0 1 14.25 19h-8.5A2.75 2.75 0 0 1 3 16.25V5a2.75 2.75 0 0 1 2.75-2.75h.44A2.75 2.75 0 0 1 8.75.5zm-5.5 3.25c-.69 0-1.25.56-1.25 1.25v11.25c0 .69.56 1.25 1.25 1.25h3.106a11.78 11.78 0 0 0 6.644-6.645V5c0-.69-.56-1.25-1.25-1.25H14V5.5H6V3.75zm9.75 10.29a13.3 13.3 0 0 1-3.46 3.46h2.21c.69 0 1.25-.56 1.25-1.25zM8.75 2c-.69 0-1.25.56-1.25 1.25V4h5v-.75c0-.69-.56-1.25-1.25-1.25z"} />
    </svg>
  )
}
