import type { IconProps } from './types'

export function IconListNumbers({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M3.5 11a2 2 0 0 1 2 2c0 .605-.258 1.083-.567 1.45-.297.35-.676.639-.983.868l-.238.182H5.5V17h-4v-.75c0-.586.3-1.03.598-1.342.288-.302.663-.573.952-.789.318-.239.564-.435.736-.639.16-.188.214-.335.214-.48a.5.5 0 0 0-1 0H1.5a2 2 0 0 1 2-2M18 15.5H7.5V14H18zM18 10.75H7.5v-1.5H18zM4.5 9H3V5.595A3 3 0 0 1 1.5 6V4.5A1.5 1.5 0 0 0 3 3h1.5zM18 6H7.5V4.5H18z"} />
    </svg>
  )
}
