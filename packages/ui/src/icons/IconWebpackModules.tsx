import type { IconProps } from './types'

export function IconWebpackModules({size, ...props}: IconProps) {
  return (
    <svg fill={"currentColor"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"none"} />
      <path />
      <clipPath>
        <rect />
      </clipPath>
    </svg>
  )
}
