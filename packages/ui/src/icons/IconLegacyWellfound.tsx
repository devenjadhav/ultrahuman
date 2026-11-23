import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyWellfound({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <clipPath id={"" + id + "-a"}>
        <path d={"m0 0h16v16h-16z"} />
      </clipPath>
      <g clipPath={"url(#" + id + "-a)"}>
        <path clipRule={"evenodd"} d={"m16 8c0 4.4183-3.5817 8-8 8-4.41828 0-8-3.5817-8-8 0-4.41828 3.58172-8 8-8 4.4183 0 8 3.58172 8 8zm-2.9464-.60713c.5227 0 .9464-.42374.9464-.94644s-.4237-.94643-.9464-.94643-.9465.42373-.9465.94643.4238.94644.9465.94644zm-11.0536-1.82815 1.74948 5.63708h1.73541l1.11621-4.06993 1.09416 4.06993h1.73563l1.77021-5.63708h-1.62833l-1.03273 4.05262-1.12205-4.05262h-1.63377l-1.1227 4.05262-1.03273-4.05262zm12 4.75548c0 .5227-.4237.9464-.9464.9464s-.9465-.4237-.9465-.9464c0-.52269.4238-.94642.9465-.94642s.9464.42373.9464.94642z"} fill={"currentColor"} fillRule={"evenodd"} />
      </g>
    </svg>
  )
}
