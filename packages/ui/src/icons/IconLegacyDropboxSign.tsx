import type { IconProps } from './types'

export function IconLegacyDropboxSign({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 10 10"} fill={"none"} width={size ?? "10"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g>
        <path d={"M0.599998 4.32319L4.99961 7.40231V3.59667L0.599998 0.5V4.32319Z"} fill={"#0061FE"} />
        <path d={"M9.39917 0.5L4.99957 3.59667V7.4021L9.39917 4.32296V0.5Z"} fill={"#1E1919"} />
        <path d={"M9.39917 6.67679L4.99957 3.59766V7.4033L9.39917 10.5V6.67679Z"} fill={"#0061FE"} />
        <path d={"M0.599998 10.4997L4.99961 7.40309V3.59766L0.599998 6.67679V10.4997Z"} fill={"#1E1919"} />
      </g>
    </svg>
  )
}
