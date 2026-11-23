import { useId } from 'react'
import type { IconProps } from './types'

export function IconNonOriginRocketEmoji({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 24 24"} fill={"none"} width={size ?? "24"} height={size ?? "24"} {...props} aria-hidden="true" focusable="false">
      <path d={"M5 23C7.20914 23 9 21.2091 9 19C9 16.7909 7.20914 15 5 15C2.79086 15 1 16.7909 1 19V23L5 21V23Z"} fill={"url(#" + id + "-paint0_radial_614_12160)"} />
      <path d={"M5 23C7.20914 23 9 21.2091 9 19C9 16.7909 7.20914 15 5 15C2.79086 15 1 16.7909 1 19V23L5 21V23Z"} fill={"url(#" + id + "-paint1_radial_614_12160)"} fillOpacity={"0.7"} />
      <path d={"M11 18.5L5.5 13C5.5 13 4.15543 14.0972 4 15L9 20C9.90282 19.8446 11 18.5 11 18.5Z"} fill={"url(#" + id + "-paint2_linear_614_12160)"} />
      <path d={"M11 18.5L5.5 13C5.5 13 4.15543 14.0972 4 15L9 20C9.90282 19.8446 11 18.5 11 18.5Z"} fill={"url(#" + id + "-paint3_linear_614_12160)"} />
      <path d={"M21.2693 1.4945C22.0236 1.27897 22.721 1.97639 22.5055 2.73074L21 8L16 3L21.2693 1.4945Z"} fill={"url(#" + id + "-paint4_linear_614_12160)"} />
      <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M6.5 11.5L3.5 8.5L5.65686 6.34314C7.15715 4.84285 9.19198 4 11.3137 4H14L6.5 11.5ZM20 10L12.5 17.5L15.5 20.5L17.1144 18.8856C18.3384 17.6616 19.1323 16.0737 19.3771 14.3601L20 10Z"} fill={"url(#" + id + "-paint5_linear_614_12160)"} />
      <path d={"M11.75 19.25L17.7639 13.2361C19.2344 11.7656 20.3424 9.97289 21 8L16 3C14.0271 3.65763 12.2344 4.76556 10.7639 6.23607L4.75 12.25L11.75 19.25Z"} fill={"url(#" + id + "-paint6_radial_614_12160)"} />
      <circle cx={"14"} cy={"10"} r={"3"} fill={"url(#" + id + "-paint7_radial_614_12160)"} />
      <circle cx={"14"} cy={"10"} r={"3"} fill={"url(#" + id + "-paint8_linear_614_12160)"} />
      <defs>
        <radialGradient id={"" + id + "-paint0_radial_614_12160"} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(4 20) rotate(135) scale(6.36396)"}>
          <stop stopColor={"#FFC612"} />
          <stop offset={"1"} stopColor={"#FE6277"} />
        </radialGradient>
        <radialGradient id={"" + id + "-paint1_radial_614_12160"} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(3.5 20.5) rotate(135) scale(4.94975)"}>
          <stop offset={"0.481509"} stopColor={"#FFC612"} stopOpacity={"0"} />
          <stop offset={"1"} stopColor={"#CB1B1B"} />
        </radialGradient>
        <linearGradient id={"" + id + "-paint2_linear_614_12160"} x1={"3.79032"} y1={"13.5"} x2={"10.5"} y2={"20.2097"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#501AA7"} />
          <stop offset={"0.25"} stopColor={"#612EB2"} />
          <stop offset={"0.5"} stopColor={"#8655D6"} />
          <stop offset={"0.75"} stopColor={"#612EB2"} />
          <stop offset={"1"} stopColor={"#501AA7"} />
        </linearGradient>
        <linearGradient id={"" + id + "-paint3_linear_614_12160"} x1={"8.5"} y1={"15.5"} x2={"7"} y2={"17"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#33185D"} />
          <stop offset={"1"} stopColor={"#33185D"} stopOpacity={"0"} />
        </linearGradient>
        <linearGradient id={"" + id + "-paint4_linear_614_12160"} x1={"16.371"} y1={"2.5"} x2={"21.5"} y2={"7.62903"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#33185D"} />
          <stop offset={"0.2"} stopColor={"#612EB2"} />
          <stop offset={"0.457099"} stopColor={"#8655D6"} />
          <stop offset={"0.539842"} stopColor={"#8655D6"} />
          <stop offset={"0.8"} stopColor={"#612EB2"} />
          <stop offset={"1"} stopColor={"#33185D"} />
        </linearGradient>
        <linearGradient id={"" + id + "-paint5_linear_614_12160"} x1={"4.03226"} y1={"7.19355"} x2={"16.8065"} y2={"19.9677"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#8655D6"} />
          <stop offset={"0.142857"} stopColor={"#612EB2"} />
          <stop offset={"0.285714"} stopColor={"#33185D"} />
          <stop offset={"0.428571"} />
          <stop offset={"0.571429"} />
          <stop offset={"0.714286"} stopColor={"#33185D"} />
          <stop offset={"0.857143"} stopColor={"#612EB2"} />
          <stop offset={"1"} stopColor={"#8655D6"} />
        </linearGradient>
        <radialGradient id={"" + id + "-paint6_radial_614_12160"} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(12.5 11.5) rotate(45) scale(5.65685 28.6817)"}>
          <stop offset={"0.725228"} stopColor={"white"} />
          <stop offset={"0.909575"} stopColor={"#6E77C8"} />
        </radialGradient>
        <radialGradient id={"" + id + "-paint7_radial_614_12160"} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(14 10) rotate(90) scale(3)"}>
          <stop stopColor={"#501AA7"} />
          <stop offset={"0.333333"} stopColor={"#612EB2"} />
          <stop offset={"0.666667"} stopColor={"#AC80F3"} />
          <stop offset={"1"} stopColor={"#501AA7"} />
        </radialGradient>
        <linearGradient id={"" + id + "-paint8_linear_614_12160"} x1={"16"} y1={"8"} x2={"12"} y2={"12"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#33185D"} />
          <stop offset={"1"} stopColor={"#33185D"} stopOpacity={"0"} />
        </linearGradient>
      </defs>
    </svg>
  )
}
