import type { IconProps } from './types'

export function IconOriginAvatarSilhouette({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 40 40"} fill={"currentColor"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path d={"M15.1406 29.8147C17.8255 27.1302 22.1805 27.13 24.8652 29.8147L31.4512 36.4006C28.267 38.8091 24.3012 40.2385 20.001 40.2385 15.7008 40.2385 11.735 38.8091 8.5508 36.4006L15.1406 29.8147Z"} fill={"var(--origin-color-icon-base-inverse)"} />
      <path d={"M20.002 10.3C23.7987 10.3003 26.877 13.3783 26.877 17.175 26.877 20.9718 23.7987 24.0498 20.002 24.05 16.205 24.05 13.126 20.972 13.126 17.175 13.126 13.3781 16.205 10.3001 20.002 10.3Z"} fill={"var(--origin-color-icon-base-inverse)"} />
      <circle cx={"20"} cy={"20"} r={"19.5"} fill={"none"} stroke={"var(--origin-color-icon-base-subdued)"} vectorEffect={"non-scaling-stroke"} />
    </svg>
  )
}
