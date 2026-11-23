import type { IconProps } from './types'

export function IconShapes({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M19 16.796 18.305 18h-8.11L9.5 16.797 13.527 10h1.447zm-7.58-.296h5.661l-2.831-4.78zM5 9a4 4 0 1 1 0 8 4 4 0 0 1 0-8m0 1.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M12.75 1c.966 0 1.75.784 1.75 1.75v4a1.75 1.75 0 0 1-1.75 1.75h-4A1.75 1.75 0 0 1 7 6.75v-4C7 1.784 7.784 1 8.75 1zm-4 1.5a.25.25 0 0 0-.25.25v4c0 .138.112.25.25.25h4a.25.25 0 0 0 .25-.25v-4a.25.25 0 0 0-.25-.25z"} />
    </svg>
  )
}
