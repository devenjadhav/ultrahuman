import type { IconProps } from './types'

export function IconLegacyUpArrowInCircleCarbon({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"none"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <path d={"M15.5 8C15.5 12.1421 12.1421 15.5 8 15.5C3.85786 15.5 0.5 12.1421 0.5 8C0.5 3.85786 3.85786 0.5 8 0.5C12.1421 0.5 15.5 3.85786 15.5 8Z"} fill={"red"} stroke={"red"} />
      <path d={"M7.55192 5.53913L7.55193 11.6357L8.35598 11.6357L8.35598 5.53913L10.4843 7.66747L10.7681 7.9513L11.3366 7.38283L11.0528 7.0982L8.23859 4.284L7.95395 4.00017L7.67012 4.284L4.85592 7.0982L4.57129 7.38283L5.13976 7.9513L5.42439 7.66747L7.55192 5.53913Z"} fill={"blue"} />
    </svg>
  )
}
