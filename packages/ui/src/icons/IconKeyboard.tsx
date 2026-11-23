import type { IconProps } from './types'

export function IconKeyboard({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M5.5 13.5h-2V12h2zM13 13.5H7V12h6zM16.5 13.5h-2V12h2zM16.5 10.5h-13V9h13z"} />
      <path fill={"currentColor"} d={"M16.75 1.75A2.75 2.75 0 0 1 14 4.5H9.75c-.69 0-1.25.56-1.25 1.25V6h8.25a2.75 2.75 0 0 1 2.75 2.75v5a2.75 2.75 0 0 1-2.75 2.75H3.25A2.75 2.75 0 0 1 .5 13.75v-5A2.75 2.75 0 0 1 3.25 6H7v-.25A2.75 2.75 0 0 1 9.75 3H14c.69 0 1.25-.56 1.25-1.25V1.5h1.5zM3.25 7.5C2.56 7.5 2 8.06 2 8.75v5c0 .69.56 1.25 1.25 1.25h13.5c.69 0 1.25-.56 1.25-1.25v-5c0-.69-.56-1.25-1.25-1.25z"} />
    </svg>
  )
}
