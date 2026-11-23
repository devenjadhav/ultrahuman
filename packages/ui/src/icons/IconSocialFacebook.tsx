import type { IconProps } from './types'

export function IconSocialFacebook({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 24 24"} stroke={"transparent"} width={size ?? 24} height={size ?? 24} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} fillRule={"evenodd"} d={"M22 12.06c0-1.923-.548-3.805-1.579-5.424a10 10 0 0 0-4.236-3.712 9.95 9.95 0 0 0-10.68 1.488 10.07 10.07 0 0 0-3.075 4.73 10.1 10.1 0 0 0-.054 5.653 10.07 10.07 0 0 0 2.983 4.79A9.97 9.97 0 0 0 10.438 22v-7.031h-2.54V12.06h2.54V9.843c0-2.521 1.493-3.915 3.776-3.915 1.094 0 2.239.197 2.239.197V8.6h-1.261c-1.243 0-1.63.776-1.63 1.572v1.887h2.775l-.444 2.909h-2.33V22a10 10 0 0 0 6.04-3.404A10.1 10.1 0 0 0 22 12.06"} clipRule={"evenodd"} />
    </svg>
  )
}
