import type { IconProps } from './types'

export function IconCocktail({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M16.321.936 14.85 3H19l.53 1.28-8.78 8.78V17H14v1.5H6V17h3.25v-3.94L.47 4.28 1 3h12.006L15.1.064zM10 11.69l7.19-7.19h-3.412l-3.165 4.436-1.22-.872L11.935 4.5H2.811z"} />
    </svg>
  )
}
