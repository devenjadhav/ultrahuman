import type { IconProps } from './types'

export function IconSparkles({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M5 12.5A2.5 2.5 0 0 0 7.5 15v1A2.5 2.5 0 0 0 5 18.5H4A2.5 2.5 0 0 0 1.5 16v-1A2.5 2.5 0 0 0 4 12.5zM12.25.5a7.25 7.25 0 0 0 7.25 7.25v1.5a7.25 7.25 0 0 0-7.25 7.25h-1.5A7.25 7.25 0 0 0 3.5 9.25v-1.5A7.25 7.25 0 0 0 10.75.5zm-.75 3.545A8.78 8.78 0 0 1 7.045 8.5a8.78 8.78 0 0 1 4.455 4.456A8.78 8.78 0 0 1 15.956 8.5 8.78 8.78 0 0 1 11.5 4.045"} />
    </svg>
  )
}
