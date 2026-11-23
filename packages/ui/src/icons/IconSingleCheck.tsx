import type { IconProps } from './types'

export function IconSingleCheck({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M16.53 10.03 8.56 18H7.44l-3.97-3.97 1.06-1.06L8 16.44l7.47-7.47z"} />
      <path fill={"var(--origin-color-icon-base-subdued)"} d={"M16.53 3.03 8.56 11H7.44L3.47 7.03l1.06-1.06L8 9.44l7.47-7.47z"} />
    </svg>
  )
}
