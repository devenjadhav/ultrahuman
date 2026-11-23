import type { IconProps } from './types'

export function IconTag({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.695 7.653a2.305 2.305 0 1 1 0 4.61 2.305 2.305 0 0 1 0-4.61m0 1.383a.922.922 0 1 0 0 1.843.922.922 0 0 0 0-1.843"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.5 3.5c.73 0 1.429.29 1.944.806l3.75 3.75a2.75 2.75 0 0 1 0 3.888l-3.75 3.75a2.75 2.75 0 0 1-1.944.806H3.75A2.75 2.75 0 0 1 1 13.75v-7.5A2.75 2.75 0 0 1 3.75 3.5zM3.75 5c-.69 0-1.25.56-1.25 1.25v7.5c0 .69.56 1.25 1.25 1.25h9.75c.331 0 .65-.132.884-.366l3.75-3.75a1.25 1.25 0 0 0 0-1.768l-3.75-3.75A1.25 1.25 0 0 0 13.5 5z"} />
    </svg>
  )
}
