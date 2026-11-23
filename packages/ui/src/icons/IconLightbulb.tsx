import type { IconProps } from './types'

export function IconLightbulb({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M10 3.5a4 4 0 0 1 4 4h-1.5A2.5 2.5 0 0 0 10 5z"} />
      <path fill={"currentColor"} d={"M10 .5a7 7 0 0 1 7 7c0 1.954-.859 3.427-1.606 4.679C14.618 13.478 14 14.495 14 15.75v1a2.75 2.75 0 0 1-2.75 2.75h-2.5A2.75 2.75 0 0 1 6 16.75v-1c0-1.255-.618-2.272-1.394-3.571C3.86 10.927 3 9.454 3 7.5a7 7 0 0 1 7-7m-2.5 16v.25c0 .69.56 1.25 1.25 1.25h2.5c.69 0 1.25-.56 1.25-1.25v-.25zM10 2a5.5 5.5 0 0 0-5.5 5.5c0 1.498.641 2.65 1.394 3.91.617 1.034 1.347 2.19 1.55 3.59h5.113c.202-1.4.932-2.556 1.55-3.59.752-1.26 1.393-2.412 1.393-3.91A5.5 5.5 0 0 0 10 2"} />
    </svg>
  )
}
