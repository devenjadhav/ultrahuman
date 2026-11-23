import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacySplitTemplateAsana({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 10 9"} fill={"none"} width={size ?? "10"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g>
        <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M7.17479 2.17314C7.17479 3.37345 6.20115 4.34653 5.00003 4.34653C3.79887 4.34653 2.82521 3.37345 2.82521 2.17314C2.82521 0.973073 3.79887 0 5.00003 0C6.20115 0 7.17479 0.973073 7.17479 2.17314ZM2.17483 4.88989C0.973711 4.88989 0 5.86267 0 7.06297C0 8.26321 0.973711 9.23621 2.17483 9.23621C3.37599 9.23621 4.34975 8.26321 4.34975 7.06297C4.34975 5.86267 3.37599 4.88989 2.17483 4.88989ZM7.82521 4.88969C6.62407 4.88969 5.65037 5.86267 5.65037 7.06297C5.65037 8.26321 6.62407 9.23621 7.82521 9.23621C9.0263 9.23621 10 8.26321 10 7.06297C10 5.86267 9.0263 4.88969 7.82521 4.88969Z"} fill={"url(#" + id + "-paint0_radial_12852_8419)"} />
      </g>
      <defs>
        <radialGradient id={"" + id + "-paint0_radial_12852_8419"} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(5.02707 5.31709) rotate(146.669) scale(4.28117 4.15836)"}>
          <stop stopColor={"#FFB900"} />
          <stop offset={"0.74709"} stopColor={"#FA5C86"} />
          <stop offset={"1"} stopColor={"#F95353"} />
        </radialGradient>
      </defs>
    </svg>
  )
}
