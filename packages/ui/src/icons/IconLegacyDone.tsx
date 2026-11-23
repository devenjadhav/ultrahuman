import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyDone({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 14 10"} fill={"none"} width={size ?? "14"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g id={"" + id + "-Done"}>
        <path id={"" + id + "-Vector"} d={"M1.5 4.728L5.358 8.587L12.945 1"} stroke={"currentColor"} />
      </g>
    </svg>
  )
}
