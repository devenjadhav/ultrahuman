import type { IconProps } from './types'

export function IconLegacyFlame({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 12 15"} fill={"none"} width={size ?? "12"} height={size ?? "15"} {...props} aria-hidden="true" focusable="false">
      <path d={"M0.970689 7.53453C-0.173136 12.3561 3.3978 13.8364 5.51978 13.9739C7.21834 14.0839 7.97956 13.839 8.73239 13.3748C12.5179 11.0401 11.1834 7.60854 10.1622 6.26569C9.78089 7.1285 9.05011 7.87288 8.73239 8.13722C9.16813 4.25457 6.48559 1.7613 5.08985 1C5.36219 2.57336 4.52247 3.83374 4.06857 4.26726C1.86627 6.37069 2.92728 7.89238 3.35936 9.51411C3.00532 9.41261 1.32247 8.08436 0.970689 7.53453Z"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} opacity={"0.8"} />
    </svg>
  )
}
