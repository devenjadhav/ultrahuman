import { useId } from 'react'
import type { IconProps } from './types'

export function IconEmojiSmiling({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 24 24"} stroke={"transparent"} width={size ?? 24} height={size ?? 24} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-ilinga)"}>
        <path fill={"url(#" + id + "-ilingb)"} d={"M12 21.375a9.375 9.375 0 1 0 0-18.75 9.375 9.375 0 1 0 0 18.75"} />
        <path fill={"url(#" + id + "-ilingc)"} d={"M6.434 15.205a3.125 3.125 0 1 0 0-6.25 3.125 3.125 0 0 0 0 6.25"} />
        <path fill={"url(#" + id + "-ilingd)"} d={"M17.566 15.125a3.125 3.125 0 1 0 0-6.25 3.125 3.125 0 0 0 0 6.25"} />
        <path fill={"#302C3B"} d={"M13.32 9.751c1.18-1.314 3.014-1.315 4.195 0 .18.202.288-.016.23-.187-1.147-3.393-3.51-3.393-4.656 0-.057.171.05.388.231.187M6.486 9.751c1.18-1.314 3.014-1.315 4.194 0 .18.202.29-.016.23-.187-1.146-3.393-3.508-3.393-4.655 0-.057.171.05.388.23.187M15.913 13.372c-2.384 1.716-5.445 1.715-7.828 0-.337-.242-.54.02-.43.226 1.829 3.498 6.86 3.497 8.69 0 .108-.206-.093-.468-.432-.226"} />
      </g>
      <defs>
        <radialGradient id={"" + id + "-ilingc"} cx={"0"} cy={"0"} r={"1"} gradientTransform={"translate(6.434 12.08)scale(3.125)"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#F18D84"} />
          <stop offset={"0.251"} stopColor={"#F29180"} stopOpacity={"0.749"} />
          <stop offset={"0.512"} stopColor={"#F49E73"} stopOpacity={"0.488"} />
          <stop offset={"0.775"} stopColor={"#F8B25F"} stopOpacity={"0.225"} />
          <stop offset={"1"} stopColor={"#FDCA47"} stopOpacity={"0"} />
        </radialGradient>
        <radialGradient id={"" + id + "-ilingd"} cx={"0"} cy={"0"} r={"1"} gradientTransform={"translate(17.566 12)scale(3.125)"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#F18D84"} />
          <stop offset={"0.251"} stopColor={"#F29180"} stopOpacity={"0.749"} />
          <stop offset={"0.512"} stopColor={"#F49E73"} stopOpacity={"0.488"} />
          <stop offset={"0.775"} stopColor={"#F8B25F"} stopOpacity={"0.225"} />
          <stop offset={"1"} stopColor={"#FDCA47"} stopOpacity={"0"} />
        </radialGradient>
        <linearGradient id={"" + id + "-ilingb"} x1={"12"} x2={"12"} y1={"21.375"} y2={"2.625"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#FFA027"} />
          <stop offset={"0.272"} stopColor={"#FFC151"} />
          <stop offset={"0.763"} stopColor={"#FFC93F"} />
          <stop offset={"1"} stopColor={"#FFE261"} />
        </linearGradient>
        <clipPath id={"" + id + "-ilinga"}>
          <path fill={"#fff"} d={"M2 2h20v20H2z"} />
        </clipPath>
      </defs>
    </svg>
  )
}
