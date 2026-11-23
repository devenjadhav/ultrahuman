import type { IconProps } from './types'

export function IconWarning({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M10 12.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5M10.75 11h-1.5V6.5h1.5z"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M7.577 2.873c1.08-1.83 3.766-1.83 4.846 0l6.195 10.487c1.1 1.863-.293 4.14-2.423 4.14H3.805c-2.13 0-3.523-2.277-2.423-4.14zm3.555.762c-.5-.846-1.764-.846-2.264 0L2.674 14.123c-.48.811.102 1.877 1.132 1.877h12.389c1.029 0 1.61-1.066 1.131-1.877z"} />
    </svg>
  )
}
