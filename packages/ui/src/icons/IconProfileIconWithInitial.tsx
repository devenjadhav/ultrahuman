import { useId } from 'react'
import type { IconProps } from './types'

export function IconProfileIconWithInitial({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 " + id + " " + id + ""} fill={"currentColor"} width={size ?? "RESOURCEpx"} height={size ?? "RESOURCEpx"} {...props} aria-hidden="true" focusable="false">
      <g>
        <circle />
      </g>
    </svg>
  )
}
