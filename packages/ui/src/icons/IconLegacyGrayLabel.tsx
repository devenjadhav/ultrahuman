import type { IconProps } from './types'

export function IconLegacyGrayLabel({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 14 10"} fill={"none"} width={size ?? "14"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M0 10H1H11L14 5L11 0H1H0V1V9V10ZM10.4338 1L12.8338 5L10.4338 9H1V1H10.4338ZM9.75 5C9.75 5.55228 9.30228 6 8.75 6C8.19772 6 7.75 5.55228 7.75 5C7.75 4.44772 8.19772 4 8.75 4C9.30228 4 9.75 4.44772 9.75 5ZM10.75 5C10.75 6.10457 9.85457 7 8.75 7C7.64543 7 6.75 6.10457 6.75 5C6.75 3.89543 7.64543 3 8.75 3C9.85457 3 10.75 3.89543 10.75 5Z"} fill={"currentColor"} />
    </svg>
  )
}
