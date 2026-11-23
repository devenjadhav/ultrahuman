import type { IconProps } from './types'

export function IconCar({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M5.75 10a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5M14.25 10a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5"} />
      <path fill={"currentColor"} d={"M13.61 2.5c1.311 0 2.44.926 2.697 2.21l.576 2.882A2.25 2.25 0 0 1 18.5 9.75v5.5a2.25 2.25 0 0 1-2.25 2.25h-1A2.25 2.25 0 0 1 13 15.25V15H7v.25a2.25 2.25 0 0 1-2.25 2.25h-1a2.25 2.25 0 0 1-2.25-2.25v-5.5a2.25 2.25 0 0 1 1.616-2.158l.577-2.881A2.75 2.75 0 0 1 6.39 2.5zM3 15.25c0 .414.336.75.75.75h1a.75.75 0 0 0 .75-.75V15H3zm11.5 0c0 .414.336.75.75.75h1a.75.75 0 0 0 .75-.75V15h-2.5zM3.75 9a.75.75 0 0 0-.75.75v3.75h14V9.75a.75.75 0 0 0-.75-.75zm2.64-5a1.25 1.25 0 0 0-1.226 1.005L4.665 7.5h10.67l-.5-2.495A1.25 1.25 0 0 0 13.61 4z"} />
    </svg>
  )
}
