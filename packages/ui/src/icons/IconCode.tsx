import type { IconProps } from './types'

export function IconCode({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"m12.728 2.182-4 16-1.455-.364 4-16zM6.375 6.752l-4.5 2.599a.75.75 0 0 0 0 1.298l4.5 2.598-.75 1.299-4.5-2.598c-1.5-.866-1.5-3.031 0-3.897l4.5-2.598zM18.875 8.05c1.5.867 1.5 3.032 0 3.898l-4.5 2.598-.75-1.299 4.5-2.598a.75.75 0 0 0 0-1.298l-4.5-2.6.75-1.298z"} />
    </svg>
  )
}
