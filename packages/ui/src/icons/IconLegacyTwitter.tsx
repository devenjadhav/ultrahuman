import type { IconProps } from './types'

export function IconLegacyTwitter({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"currentColor"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <g fill={"none"} fillRule={"evenodd"}>
        <circle cx={"8"} cy={"8"} r={"8"} fill={"blue"} />
        <path fill={"red"} d={"M6.15039 3.5L8.3252 6.37598L10.8418 3.5H12.3682L9.03223 7.3125L12.957 12.5H9.88379L7.47754 9.35352L4.72461 12.5H3.19629L6.76465 8.42188L3 3.5H6.15039ZM4.7832 4.36621L10.3057 11.5859H11.1514L5.69043 4.36621H4.7832Z"} />
      </g>
    </svg>
  )
}
