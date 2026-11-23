import type { IconProps } from './types'

export function IconAppsLoom({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M18.5 9.11h-5.179l4.485-2.59-.89-1.54-4.485 2.589 2.59-4.485-1.542-.89-2.59 4.484V1.5H9.11v5.179L6.52 2.194l-1.54.89 2.588 4.484-4.484-2.589-.89 1.542 4.485 2.59H1.5v1.78h5.178L2.194 13.48l.89 1.541 4.485-2.59-2.59 4.486 1.541.89 2.59-4.485V18.5h1.78v-5.29l2.637 4.568 1.445-.834-2.637-4.569 4.58 2.646.89-1.542-4.484-2.59H18.5zM10 12.42a2.42 2.42 0 1 1 0-4.84 2.42 2.42 0 0 1 0 4.84"} />
    </svg>
  )
}
