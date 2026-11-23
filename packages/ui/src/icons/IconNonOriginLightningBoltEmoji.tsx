import { useId } from 'react'
import type { IconProps } from './types'

export function IconNonOriginLightningBoltEmoji({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 12 12"} fill={"none"} width={size ?? "12"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M7.38197 0.665428L2.2801 6.15975C1.98303 6.47967 2.20992 6.99997 2.6465 6.99997H5.07132L4.19017 11.112C4.13695 11.3603 4.445 11.5206 4.61782 11.3345L9.71968 5.8402C10.0168 5.52027 9.78987 4.99997 9.35329 4.99997H6.92846L7.80962 0.887923C7.86283 0.639593 7.55478 0.479321 7.38197 0.665428Z"} fill={"url(#" + id + "-" + id + ")"} />
      <defs>
        <radialGradient cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(5.99989 5.99997) rotate(90) scale(6.15398 4.37998)"}>
          <stop stopColor={"#FFD758"} />
          <stop offset={"0.5"} stopColor={"#FFC612"} />
          <stop offset={"1"} stopColor={"#FFA012"} />
        </radialGradient>
      </defs>
    </svg>
  )
}
