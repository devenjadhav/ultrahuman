import type { IconProps } from './types'

export function IconLinesThreePencil({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M13.842 4.625a2.25 2.25 0 0 1 3.074-.823l1.732 1a2.25 2.25 0 0 1 .824 3.073l-3.541 6.133a2.25 2.25 0 0 1-.824.823l-2.482 1.434c-1.166.673-2.625-.17-2.625-1.516v-2.866c0-.395.104-.783.302-1.125zM11.6 11.508a.75.75 0 0 0-.101.375v2.866a.25.25 0 0 0 .375.216l2.482-1.433a.75.75 0 0 0 .275-.274l2.289-3.965-3.031-1.751zM16.166 5.1a.75.75 0 0 0-1.025.275l-.502.868 3.03 1.75.503-.868a.75.75 0 0 0-.274-1.025zM8 15.5H2V14h6zM8.5 10.75H2v-1.5h6.5zM11 6H2V4.5h9z"} />
    </svg>
  )
}
