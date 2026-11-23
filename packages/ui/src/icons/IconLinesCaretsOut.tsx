import type { IconProps } from './types'

export function IconLinesCaretsOut({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"m13.487 15.03-2.603 2.604a1.25 1.25 0 0 1-1.673.086l-.095-.086-2.603-2.604 1.06-1.06L10 16.397l2.427-2.427zM18 12.5H2V11h16zM18 9H2V7.5h16zM9.21 2.28a1.25 1.25 0 0 1 1.674.086l2.603 2.604-1.06 1.06L10 3.604 7.573 6.03l-1.06-1.06 2.603-2.604z"} />
    </svg>
  )
}
