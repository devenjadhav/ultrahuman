import type { IconProps } from './types'

export function IconAppsMonochromeMicrosoft({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-neutral-40)"} d={"M2 2.066h7.62v7.62H2zM2 10.446h7.62v7.62H2zM10.38 2.066H18v7.62h-7.62zM10.38 10.446H18v7.62h-7.62z"} />
    </svg>
  )
}
