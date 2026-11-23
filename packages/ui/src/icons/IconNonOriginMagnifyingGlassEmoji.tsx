import { useId } from 'react'
import type { IconProps } from './types'

export function IconNonOriginMagnifyingGlassEmoji({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 12 12"} fill={"none"} width={size ?? "12"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_998_58332-" + id + ")"}>
        <path d={"M6.5 6.5L10 10"} stroke={"url(#" + id + "-paint0_linear_998_58332-" + id + ")"} />
        <path d={"M6.5 6.5L10 10"} stroke={"url(#" + id + "-paint1_linear_998_58332-" + id + ")"} />
        <path d={"M9.25 9.25L11 11"} stroke={"url(#" + id + "-paint2_linear_998_58332-" + id + ")"} strokeWidth={"2"} strokeLinecap={"round"} />
        <g filter={"url(#" + id + "-filter0_i_998_58332-" + id + ")"}>
          <circle cx={"4.5"} cy={"4.5"} r={"4"} fill={"url(#" + id + "-paint3_linear_998_58332-" + id + ")"} />
        </g>
        <circle cx={"4.5"} cy={"4"} r={"3"} fill={"url(#" + id + "-paint4_radial_998_58332-" + id + ")"} />
        <g filter={"url(#" + id + "-filter1_i_998_58332-" + id + ")"}>
          <circle cx={"4.5"} cy={"4.5"} r={"4.25"} stroke={"url(#" + id + "-paint5_radial_998_58332-" + id + ")"} strokeWidth={"0.5"} />
        </g>
        <circle cx={"4.5"} cy={"4.5"} r={"3.875"} stroke={"url(#" + id + "-paint6_radial_998_58332-" + id + ")"} strokeWidth={"0.25"} />
      </g>
      <defs>
        <filter id={"" + id + "-filter0_i_998_58332-" + id + ""} x={"0.5"} y={"0.5"} width={"8"} height={"8"} filterUnits={"userSpaceOnUse"} colorInterpolationFilters={"sRGB"}>
          <feFlood floodOpacity={"0"} result={"BackgroundImageFix"} />
          <feBlend mode={"normal"} in={"SourceGraphic"} in2={"BackgroundImageFix"} result={"shape"} />
          <feColorMatrix in={"SourceAlpha"} type={"matrix"} values={"0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"} result={"hardAlpha"} />
          <feOffset />
          <feGaussianBlur stdDeviation={"0.25"} />
          <feComposite in2={"hardAlpha"} operator={"arithmetic"} />
          <feColorMatrix type={"matrix"} values={"0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"} />
          <feBlend mode={"normal"} in2={"shape"} result={"effect1_innerShadow_998_58332"} />
        </filter>
        <filter id={"" + id + "-filter1_i_998_58332-" + id + ""} x={"0"} y={"0"} width={"9"} height={"9"} filterUnits={"userSpaceOnUse"} colorInterpolationFilters={"sRGB"}>
          <feFlood floodOpacity={"0"} result={"BackgroundImageFix"} />
          <feBlend mode={"normal"} in={"SourceGraphic"} in2={"BackgroundImageFix"} result={"shape"} />
          <feColorMatrix in={"SourceAlpha"} type={"matrix"} values={"0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"} result={"hardAlpha"} />
          <feOffset />
          <feGaussianBlur stdDeviation={"0.0625"} />
          <feComposite in2={"hardAlpha"} operator={"arithmetic"} />
          <feColorMatrix type={"matrix"} values={"0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.25 0"} />
          <feBlend mode={"normal"} in2={"shape"} result={"effect1_innerShadow_998_58332"} />
        </filter>
        <linearGradient id={"" + id + "-paint0_linear_998_58332-" + id + ""} x1={"7.75"} y1={"8.75"} x2={"8.75"} y2={"7.75"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#2B2B2B"} />
          <stop offset={"0.333333"} stopColor={"#8B8B8B"} />
          <stop offset={"0.666667"} stopColor={"#C4C4C4"} />
          <stop offset={"1"} stopColor={"#2B2B2B"} />
        </linearGradient>
        <linearGradient id={"" + id + "-paint1_linear_998_58332-" + id + ""} x1={"7.5"} y1={"7.5"} x2={"8.25"} y2={"8.25"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#2B2B2B"} />
          <stop offset={"1"} stopColor={"#181818"} stopOpacity={"0"} />
        </linearGradient>
        <linearGradient id={"" + id + "-paint2_linear_998_58332-" + id + ""} x1={"10.6"} y1={"9.32857"} x2={"9.4"} y2={"10.5286"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#956ED4"} />
          <stop offset={"0.326886"} stopColor={"#CAAAFF"} />
          <stop offset={"0.742578"} stopColor={"#956ED4"} />
          <stop offset={"1"} stopColor={"#612EB2"} />
        </linearGradient>
        <linearGradient id={"" + id + "-paint3_linear_998_58332-" + id + ""} x1={"4.5"} y1={"-1.5"} x2={"4.5"} y2={"8.5"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#96B7C9"} />
          <stop offset={"1"} stopColor={"#D2E1EA"} />
        </linearGradient>
        <radialGradient id={"" + id + "-paint4_radial_998_58332-" + id + ""} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(4.5 2) rotate(90) scale(5)"}>
          <stop offset={"0.298869"} stopColor={"#EFFAFE"} />
          <stop offset={"1"} stopColor={"#EFFAFE"} stopOpacity={"0"} />
        </radialGradient>
        <radialGradient id={"" + id + "-paint5_radial_998_58332-" + id + ""} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(1.25 1.75) rotate(45) scale(8.48528)"}>
          <stop stopColor={"#D9D9D9"} />
          <stop offset={"0.43869"} stopColor={"#F4F4F4"} />
          <stop offset={"0.698691"} stopColor={"#A8AEBC"} />
          <stop offset={"1"} stopColor={"#6B6B6B"} />
        </radialGradient>
        <radialGradient id={"" + id + "-paint6_radial_998_58332-" + id + ""} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(1.61111 2.05556) rotate(45) scale(7.54247)"}>
          <stop stopColor={"#B0B0B0"} />
          <stop offset={"0.43869"} stopColor={"#CCCCCC"} />
          <stop offset={"0.698691"} stopColor={"#92969E"} />
          <stop offset={"1"} stopColor={"#3D3D3D"} />
        </radialGradient>
        <clipPath id={"" + id + "-clip0_998_58332-" + id + ""}>
          <rect width={"12"} height={"12"} fill={"currentColor"} />
        </clipPath>
      </defs>
    </svg>
  )
}
