import type { IconProps } from './types'

export function IconGem({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M18.937 6.798c.75.882.707 2.19-.099 3.021l.001.001-6.865 7.167-.004.005a2.75 2.75 0 0 1-3.94 0l-.005-.005L1.16 9.82h.001a2.25 2.25 0 0 1-.1-3.022l3.592-4.225h10.694zM7.353 9.073l2.854 7.231c.253-.042.496-.16.689-.359l6.582-6.872zm-4.831 0 5.473 5.715L5.74 9.073zm-.15-1.5h3.394l1.574-3.5H5.347zm5.038 0h10.218l-2.975-3.5H8.985z"} />
    </svg>
  )
}
