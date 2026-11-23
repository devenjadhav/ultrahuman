import type { IconProps } from './types'

export function IconPencilPath({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M10.342 1.625a2.25 2.25 0 0 1 3.074-.823l1.732 1a2.25 2.25 0 0 1 .824 3.073l-3.541 6.133a2.25 2.25 0 0 1-.824.823l-2.482 1.434c-.295.17-.61.242-.914.235H4.25a.75.75 0 0 0 0 1.5h10.375a2.375 2.375 0 0 1 0 4.75H9.5v-1.5h5.125a.875.875 0 0 0 0-1.75H4.25a2.25 2.25 0 0 1 0-4.5h2.268a2 2 0 0 1-.018-.251V8.883c0-.395.104-.783.302-1.125zM8.1 8.508A.75.75 0 0 0 8 8.883v2.866a.25.25 0 0 0 .375.216l2.482-1.433a.75.75 0 0 0 .275-.274l2.289-3.965-3.031-1.751zM12.666 2.1a.75.75 0 0 0-1.025.275l-.502.868 3.03 1.75.503-.868a.75.75 0 0 0-.274-1.025z"} />
    </svg>
  )
}
