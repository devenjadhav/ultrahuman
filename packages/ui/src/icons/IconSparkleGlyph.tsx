import type { IconProps } from './types'

export function IconSparkleGlyph({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 54 54"} fill={"none"} width={size ?? 54} height={size ?? 54} {...props} aria-hidden="true" focusable="false">
      <path d={"M9.45 32.4C9.45 36.1279 12.4721 39.15 16.2 39.15V41.85C12.4721 41.85 9.45 44.8721 9.45 48.6H6.75C6.75 44.8721 3.72792 41.85 0 41.85V39.15C3.72792 39.15 6.75 36.1279 6.75 32.4H9.45Z"} />
      <path d={"M29.025 0C29.025 10.811 37.789 19.575 48.6 19.575V23.625C37.789 23.625 29.025 32.389 29.025 43.2H24.975C24.975 32.389 16.211 23.625 5.4 23.625V19.575C16.211 19.575 24.975 10.811 24.975 0H29.025ZM27 9.57129C24.6251 14.9229 20.3229 19.2251 14.9713 21.6C20.3236 23.9752 24.6253 28.2787 27 33.6313C29.375 28.278 33.678 23.975 39.0313 21.6C33.6787 19.2253 29.3752 14.9236 27 9.57129Z"} />
      <defs>
        <linearGradient x1={"71.7995"} y1={"56.829"} x2={"-10.2341"} y2={"3.52816"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#9E7BE0"} />
          <stop offset={"1"} stopColor={"#8DCAF2"} />
        </linearGradient>
      </defs>
    </svg>
  )
}
