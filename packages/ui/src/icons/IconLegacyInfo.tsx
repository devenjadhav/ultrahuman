import type { IconProps } from './types'

export function IconLegacyInfo({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 14 14"} width={size ?? "14"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <path d={"m6.6499 4.55h0.7v0.7h-0.7v-0.7z"} fill={"currentColor"} />
      <path d={"m6.6499 5.8334h0.7v3.5h-0.7v-3.5z"} fill={"currentColor"} />
      <path d={"m7 12.233c-2.8915 0-5.2333-2.3418-5.2333-5.2333 0-2.8916 2.3418-5.2333 5.2333-5.2333 2.8916 0 5.2333 2.3418 5.2333 5.2333 0 2.8915-2.3418 5.2333-5.2333 5.2333z"} stroke={"currentColor"} strokeWidth={"1.2"} />
    </svg>
  )
}
