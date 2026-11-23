import { useId } from 'react'
import type { IconProps } from './types'

export function IconNonOriginLightBulbEmoji({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 24 24"} fill={"none"} width={size ?? "24"} height={size ?? "24"} {...props} aria-hidden="true" focusable="false">
      <circle cx={"12"} cy={"21"} r={"3"} fill={"url(#" + id + "-paint0_radial_614_12254-" + id + ")"} />
      <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M16.1277 16.2409C16.4637 15.1211 17.2077 14.1839 17.984 13.3097C19.2383 11.8972 20 10.0376 20 8C20 3.58172 16.4183 0 12 0C7.58172 0 4 3.58172 4 8C4 10.0376 4.76175 11.8972 6.016 13.3097C6.79227 14.1839 7.53633 15.1211 7.87227 16.2409L8.13796 17.1265C8.64961 18.832 10.2194 20 12 20C13.7806 20 15.3504 18.832 15.862 17.1265L16.1277 16.2409Z"} fill={"url(#" + id + "-paint1_radial_614_12254-" + id + ")"} />
      <path d={"M7.57025 17.562C7.53295 17.2636 7.76564 17 8.06639 17H15.9336C16.2344 17 16.4671 17.2636 16.4297 17.562L16.0547 20.562C16.0235 20.8122 15.8108 21 15.5586 21H8.44139C8.18923 21 7.97653 20.8122 7.94525 20.562L7.57025 17.562Z"} fill={"url(#" + id + "-paint2_radial_614_12254-" + id + ")"} />
      <defs>
        <radialGradient id={"" + id + "-paint0_radial_614_12254-" + id + ""} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(12 22) rotate(90) scale(2)"}>
          <stop stopColor={"#6A6179"} />
          <stop offset={"1"} stopColor={"#372A4B"} />
        </radialGradient>
        <radialGradient id={"" + id + "-paint1_radial_614_12254-" + id + ""} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(12 8) rotate(90) scale(13.3636)"}>
          <stop offset={"0.0732287"} stopColor={"#FFFCF2"} />
          <stop offset={"0.519967"} stopColor={"#FFDD72"} />
          <stop offset={"0.745737"} stopColor={"#EDA30C"} />
        </radialGradient>
        <radialGradient id={"" + id + "-paint2_radial_614_12254-" + id + ""} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(12 19) rotate(90) scale(2 4.5)"}>
          <stop stopColor={"#DFD6DB"} />
          <stop offset={"1"} stopColor={"#796896"} />
        </radialGradient>
      </defs>
    </svg>
  )
}
