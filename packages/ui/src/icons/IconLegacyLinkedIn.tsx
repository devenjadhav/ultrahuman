import type { IconProps } from './types'

export function IconLegacyLinkedIn({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"currentColor"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <g fill={"none"} fillRule={"evenodd"}>
        <circle fill={"blue"} cx={"8"} cy={"8"} r={"8"} />
        <path d={"M6.041 11.992V6.6H4.114v5.392H6.04zm-.963-6.129c.672 0 1.09-.414 1.09-.931C6.156 4.402 5.75 4 5.091 4 4.43 4 4 4.403 4 4.932c0 .517.418.931 1.065.931h.013zm2.03 6.129h1.928V8.981c0-.161.013-.322.064-.438.139-.322.456-.655.989-.655.697 0 .976.494.976 1.22v2.884h1.928V8.9c0-1.656-.951-2.427-2.22-2.427-1.04 0-1.496.54-1.75.909h.013V6.6H7.108c.026.506 0 5.392 0 5.392z"} fill={"red"} />
      </g>
    </svg>
  )
}
