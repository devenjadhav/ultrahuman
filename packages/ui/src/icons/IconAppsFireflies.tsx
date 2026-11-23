import { useId } from 'react'
import type { IconProps } from './types'

export function IconAppsFireflies({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"url(#" + id + "-fliesa)"} d={"M7 2H2v5h5z"} />
      <path fill={"url(#" + id + "-fliesb)"} d={"M14 8H8v6h6z"} />
      <path fill={"url(#" + id + "-fliesc)"} d={"M13.38 2H8v5h10v-.71c0-1.148-.497-2.213-1.345-3.033A4.9 4.9 0 0 0 13.38 2"} />
      <path fill={"url(#" + id + "-fliesd)"} d={"M2 8v5.382c0 1.236.462 2.383 1.25 3.265C4.065 17.5 5.152 18 6.294 18H7V8z"} />
      <path fill={"url(#" + id + "-fliese)"} d={"m2 2 5 5H2z"} opacity={"0.18"} />
      <path fill={"url(#" + id + "-fliesf)"} d={"m8 8 6 6H8z"} opacity={"0.18"} />
      <path fill={"url(#" + id + "-fliesg)"} d={"M2 13.369a4.9 4.9 0 0 0 1.25 3.274C4.065 17.498 5.152 18 6.294 18H7V8z"} opacity={"0.18"} />
      <path fill={"url(#" + id + "-fliesh)"} d={"M13.38 2c1.228 0 2.398.465 3.275 1.257A4.06 4.06 0 0 1 18 6.29V7H8z"} opacity={"0.18"} />
      <defs>
        <linearGradient id={"" + id + "-fliesa"} x1={"14.161"} x2={"-6.987"} y1={"14.701"} y2={"-7.397"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#E82A73"} />
          <stop offset={"0.113"} stopColor={"#DE2D7A"} />
          <stop offset={"0.3"} stopColor={"#C5388F"} />
          <stop offset={"0.54"} stopColor={"#9B4AB0"} />
          <stop offset={"0.818"} stopColor={"#6262DE"} />
          <stop offset={"0.994"} stopColor={"#3B73FF"} />
        </linearGradient>
        <linearGradient id={"" + id + "-fliesb"} x1={"15.625"} x2={"-9.753"} y1={"15.864"} y2={"-10.655"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#FF3C82"} />
          <stop offset={"0.103"} stopColor={"#F53E88"} />
          <stop offset={"0.274"} stopColor={"#DC4598"} />
          <stop offset={"0.492"} stopColor={"#B251B2"} />
          <stop offset={"0.745"} stopColor={"#7961D7"} />
          <stop offset={"0.994"} stopColor={"#3B73FF"} />
        </linearGradient>
        <linearGradient id={"" + id + "-fliesc"} x1={"14.736"} x2={"7.981"} y1={"12.225"} y2={"-13.972"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#E82A73"} />
          <stop offset={"0.113"} stopColor={"#DE2D7A"} />
          <stop offset={"0.3"} stopColor={"#C5388F"} />
          <stop offset={"0.54"} stopColor={"#9B4AB0"} />
          <stop offset={"0.818"} stopColor={"#6262DE"} />
          <stop offset={"0.994"} stopColor={"#3B73FF"} />
        </linearGradient>
        <linearGradient id={"" + id + "-fliesd"} x1={"11.869"} x2={"-13.959"} y1={"14.807"} y2={"7.537"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#E82A73"} />
          <stop offset={"0.113"} stopColor={"#DE2D7A"} />
          <stop offset={"0.3"} stopColor={"#C5388F"} />
          <stop offset={"0.54"} stopColor={"#9B4AB0"} />
          <stop offset={"0.818"} stopColor={"#6262DE"} />
          <stop offset={"0.994"} stopColor={"#3B73FF"} />
        </linearGradient>
        <linearGradient id={"" + id + "-fliese"} x1={"-0.385"} x2={"6.825"} y1={"-4.264"} y2={"12.168"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#E82A73"} />
          <stop offset={"0.114"} stopColor={"#DE286E"} />
          <stop offset={"0.303"} stopColor={"#C52361"} />
          <stop offset={"0.544"} stopColor={"#9B1A4D"} />
          <stop offset={"0.825"} stopColor={"#620F30"} />
          <stop offset={"0.994"} stopColor={"#3D081E"} />
        </linearGradient>
        <linearGradient id={"" + id + "-fliesf"} x1={"5.141"} x2={"13.793"} y1={"0.47"} y2={"20.188"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#E82A73"} />
          <stop offset={"0.114"} stopColor={"#DE286E"} />
          <stop offset={"0.303"} stopColor={"#C52361"} />
          <stop offset={"0.544"} stopColor={"#9B1A4D"} />
          <stop offset={"0.825"} stopColor={"#620F30"} />
          <stop offset={"0.994"} stopColor={"#3D081E"} />
        </linearGradient>
        <linearGradient id={"" + id + "-fliesg"} x1={"-3.035"} x2={"13.932"} y1={"6.482"} y2={"16.866"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#E82A73"} />
          <stop offset={"0.114"} stopColor={"#DE286E"} />
          <stop offset={"0.303"} stopColor={"#C52361"} />
          <stop offset={"0.544"} stopColor={"#9B1A4D"} />
          <stop offset={"0.825"} stopColor={"#620F30"} />
          <stop offset={"0.994"} stopColor={"#3D081E"} />
        </linearGradient>
        <linearGradient id={"" + id + "-fliesh"} x1={"53.062"} x2={"55.672"} y1={"302.066"} y2={"324.121"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#E82A73"} />
          <stop offset={"0.114"} stopColor={"#DE286E"} />
          <stop offset={"0.303"} stopColor={"#C52361"} />
          <stop offset={"0.544"} stopColor={"#9B1A4D"} />
          <stop offset={"0.825"} stopColor={"#620F30"} />
          <stop offset={"0.994"} stopColor={"#3D081E"} />
        </linearGradient>
      </defs>
    </svg>
  )
}
