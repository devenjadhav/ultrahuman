import { useId } from 'react'
import type { IconProps } from './types'

export function IconEmojiNeutral({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 24 24"} stroke={"transparent"} width={size ?? 24} height={size ?? 24} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-utrala)"}>
        <path fill={"url(#" + id + "-utralb)"} d={"M12 21.375a9.375 9.375 0 1 0 0-18.75 9.375 9.375 0 1 0 0 18.75"} />
        <path fill={"#302C3B"} d={"M16.022 16.375H7.977c-.782 0-.782-1.25 0-1.25h8.045c.783 0 .783 1.25 0 1.25M8.875 12.156c.776 0 1.406-.84 1.406-1.875s-.63-1.875-1.406-1.875c-.777 0-1.407.84-1.407 1.875s.63 1.875 1.407 1.875M15.125 12.156c.776 0 1.406-.84 1.406-1.875s-.63-1.875-1.406-1.875c-.777 0-1.407.84-1.407 1.875s.63 1.875 1.407 1.875"} />
      </g>
      <defs>
        <linearGradient id={"" + id + "-utralb"} x1={"12"} x2={"12"} y1={"21.375"} y2={"2.625"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#FFA027"} />
          <stop offset={"0.272"} stopColor={"#FFC151"} />
          <stop offset={"0.763"} stopColor={"#FFC93F"} />
          <stop offset={"1"} stopColor={"#FFE261"} />
        </linearGradient>
        <clipPath id={"" + id + "-utrala"}>
          <path fill={"#fff"} d={"M2 2h20v20H2z"} />
        </clipPath>
      </defs>
    </svg>
  )
}
