import type { IconProps } from './types'

export function IconLightning({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M10.806 1.307c.878-.824 2.35-.012 2.063 1.207l-1.06 4.522H17.5l.558 1.25-8.775 9.77c-.864.962-2.442.138-2.147-1.12l1.06-4.528H2.5l-.558-1.252 8.78-9.764zm-6.623 9.6h5.905l-1.27 5.42 7-7.791H9.917l1.27-5.416z"} />
    </svg>
  )
}
