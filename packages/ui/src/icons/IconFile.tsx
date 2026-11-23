import type { IconProps } from './types'

export function IconFile({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M13.504 9.5h-7V8h7zM13.504 6.5h-7V5h7z"} />
      <path fill={"currentColor"} d={"M14.25 1A2.75 2.75 0 0 1 17 3.75v10.06L11.81 19H5.75A2.75 2.75 0 0 1 3 16.25V3.75A2.75 2.75 0 0 1 5.75 1zm-8.5 1.5c-.69 0-1.25.56-1.25 1.25v12.5c0 .69.56 1.25 1.25 1.25H10v-3.25A2.25 2.25 0 0 1 12.25 12h3.25V3.75c0-.69-.56-1.25-1.25-1.25zm6.5 11a.75.75 0 0 0-.75.75v2.94l3.69-3.69z"} />
    </svg>
  )
}
