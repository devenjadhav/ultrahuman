import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyHeaderSearch({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 12 12"} fill={"none"} width={size ?? "12"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_3012_464737)"}>
        <path d={"M4.5 0C6.98528 0 9 2.01472 9 4.5C9 5.56224 8.63116 6.53787 8.01562 7.30762L11.8525 11.1465L11.917 11.2246C12.0449 11.4186 12.0231 11.6828 11.8525 11.8535C11.6816 12.0242 11.4176 12.0453 11.2236 11.917L11.1455 11.8525L7.30859 8.01465C6.53868 8.63069 5.56273 9 4.5 9C2.01472 9 0 6.98528 0 4.5C0 2.01472 2.01472 0 4.5 0ZM4.5 1C2.567 1 1 2.567 1 4.5C1 6.433 2.567 8 4.5 8C6.433 8 8 6.433 8 4.5C8 2.567 6.433 1 4.5 1Z"} fill={"red"} />
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_3012_464737"}>
          <rect width={"12"} height={"12"} fill={"white"} />
        </clipPath>
      </defs>
    </svg>
  )
}
