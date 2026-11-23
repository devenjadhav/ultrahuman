import type { IconProps } from './types'

export function IconLegacySingleCheck({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 8 10"} fill={"currentColor"} width={size ?? "8"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g fill={"none"} fillRule={"evenodd"} stroke={"currentColor"}>
        <path opacity={".4"} d={"M.557 3.175l2.107 2.107L7.469.476"} />
        <path d={"M.557 7.175l2.107 2.107 4.805-4.806"} />
      </g>
    </svg>
  )
}
