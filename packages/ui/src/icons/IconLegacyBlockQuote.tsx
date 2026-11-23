import type { IconProps } from './types'

export function IconLegacyBlockQuote({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 15 10"} fill={"currentColor"} width={size ?? "15"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} fillRule={"evenodd"} d={"M8.968,10.968 L13.016,10.968 L13.016,6.348 L11.388,6.348 C11.256,4.456 12.136,3.312 14.336,2.52 L13.808,0.98 C10.464,1.728 8.968,3.444 8.968,7.008 L8.968,10.968 Z M0.168,10.968 L4.216,10.968 L4.216,6.348 L2.588,6.348 C2.456,4.456 3.336,3.312 5.536,2.52 L5.008,0.98 C1.664,1.728 0.168,3.444 0.168,7.008 L0.168,10.968 Z"} transform={"translate(0 -1)"} />
    </svg>
  )
}
