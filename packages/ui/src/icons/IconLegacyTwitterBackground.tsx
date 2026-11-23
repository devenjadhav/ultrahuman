import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyTwitterBackground({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 24 24"} fill={"none"} width={size ?? "24"} height={size ?? "24"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_987_1611)"}>
        <path d={"M16.9525 17.3792H15.6835L7.39938 6.54877H8.76115L16.9525 17.3792Z"} fill={"blue"} />
        <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M12 24C18.6274 24 24 18.6274 24 12C24 5.37258 18.6274 0 12 0C5.37258 0 0 5.37258 0 12C0 18.6274 5.37258 24 12 24ZM18.7775 5.25H16.4873L12.7135 9.56377L9.45069 5.25H4.725L10.3715 12.6335L5.01992 18.75H7.31146L11.4418 14.0305L15.0515 18.75H19.6602L13.7742 10.9685L18.7775 5.25Z"} fill={"blue"} />
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_987_1611"}>
          <rect width={"24"} height={"24"} fill={"red"} />
        </clipPath>
      </defs>
    </svg>
  )
}
