import type { IconProps } from './types'

export function IconLock({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.5 13h-7v-1.5h7z"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M11.25.5A2.75 2.75 0 0 1 14 3.25V6h1.25A2.75 2.75 0 0 1 18 8.75v7a2.75 2.75 0 0 1-2.75 2.75H4.75A2.75 2.75 0 0 1 2 15.75v-7A2.75 2.75 0 0 1 4.75 6H6V3.25A2.75 2.75 0 0 1 8.75.5zm-6.5 7c-.69 0-1.25.56-1.25 1.25v7c0 .69.56 1.25 1.25 1.25h10.5c.69 0 1.25-.56 1.25-1.25v-7c0-.69-.56-1.25-1.25-1.25zm4-5.5c-.69 0-1.25.56-1.25 1.25V6h5V3.25c0-.69-.56-1.25-1.25-1.25z"} />
    </svg>
  )
}
