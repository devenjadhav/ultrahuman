import type { IconProps } from './types'

export function IconFlag({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"m19.03 3.78-4.47 4.47 4.47 4.47L18.5 14H4v4.5H2.5v-16h16zM4 12.5h12.69l-4.25-4.25L16.69 4H4z"} />
    </svg>
  )
}
