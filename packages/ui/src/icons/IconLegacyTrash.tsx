import type { IconProps } from './types'

export function IconLegacyTrash({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 11 12"} fill={"currentColor"} width={size ?? "11"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <g fill={"currentColor"} fillRule={"evenodd"}>
        <polygon points={"4 4 3 4 3 10 4 10"} />
        <polygon points={"6 4 5 4 5 10 6 10"} />
        <polygon points={"8 4 7 4 7 10 8 10"} />
        <path d={"M1,12 L10,12 L10,3 L11,3 L11,2 L10,2 L8,2 L8,1 L8,0 L3,0 L3,1 L3,2 L1,2 L0,2 L0,3 L1,3 L1,12 L1,12 Z M9,11 L2,11 L2,3 L9,3 L9,11 L9,11 Z M4,1 L4,2 L7,2 L7,1 L4,1 L4,1 Z"} />
      </g>
    </svg>
  )
}
