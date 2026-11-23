import type { IconProps } from './types'

export function IconWarningFill({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M7.577 2.873c1.08-1.83 3.766-1.83 4.846 0L18.62 13.36c1.099 1.863-.294 4.14-2.424 4.14H3.806c-2.13 0-3.524-2.277-2.424-4.14zM10 12.5a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5m-.75-6V11h1.5V6.5z"} />
    </svg>
  )
}
