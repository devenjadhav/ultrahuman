import type { IconProps } from './types'

export function IconArrowsOut({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M9.211 1.78a1.25 1.25 0 0 1 1.673.086l2.603 2.604-1.06 1.06-1.677-1.676V9.25h5.397L14.47 7.573l1.06-1.06 2.604 2.603a1.25 1.25 0 0 1 0 1.768l-2.604 2.603-1.06-1.06 1.677-1.677H10.75v5.397l1.677-1.677 1.06 1.06-2.603 2.604a1.25 1.25 0 0 1-1.673.086l-.095-.086-2.603-2.604 1.06-1.06 1.677 1.677V10.75H3.854l1.676 1.677-1.06 1.06-2.604-2.603a1.25 1.25 0 0 1 0-1.768L4.47 6.513l1.06 1.06L3.854 9.25H9.25V3.854L7.573 5.53l-1.06-1.06 2.603-2.604z"} />
    </svg>
  )
}
