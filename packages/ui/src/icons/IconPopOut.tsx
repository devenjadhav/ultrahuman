import type { IconProps } from './types'

export function IconPopOut({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M17.25 9.5a2.25 2.25 0 0 1 2.25 2.25v3A2.25 2.25 0 0 1 17.25 17h-5.5a2.25 2.25 0 0 1-2.25-2.25v-3a2.25 2.25 0 0 1 2.25-2.25zm-5.5 1.5a.75.75 0 0 0-.75.75v3c0 .414.336.75.75.75h5.5a.75.75 0 0 0 .75-.75v-3a.75.75 0 0 0-.75-.75z"} />
      <path fill={"currentColor"} d={"M12.75 3a2.75 2.75 0 0 1 2.75 2.75V7.5H14V5.75c0-.69-.56-1.25-1.25-1.25h-9.5C2.56 4.5 2 5.06 2 5.75v5.5c0 .69.56 1.25 1.25 1.25H7.5V14H3.25A2.75 2.75 0 0 1 .5 11.25v-5.5A2.75 2.75 0 0 1 3.25 3z"} />
    </svg>
  )
}
