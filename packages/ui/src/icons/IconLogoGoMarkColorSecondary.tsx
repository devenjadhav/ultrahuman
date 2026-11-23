import type { IconProps } from './types'

export function IconLogoGoMarkColorSecondary({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 32 32"} stroke={"transparent"} width={size ?? 32} height={size ?? 32} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-logo-superhuman-neutral)"} d={"M31.702 8.538A9.004 9.004 0 0 0 23.43.282 96 96 0 0 0 8.538.298 8.996 8.996 0 0 0 .282 8.57a96 96 0 0 0 .016 14.892 9.004 9.004 0 0 0 8.272 8.256c4.955.379 9.931.379 14.892-.016a9.004 9.004 0 0 0 8.256-8.272 96 96 0 0 0-.016-14.892"} />
      <path fill={"var(--origin-color-logo-hero-default)"} d={"M15.107 13.953a1.04 1.04 0 0 1 1.784 0l6.725 11.386c.527.903-.474 1.926-1.399 1.42L16.5 23.626a1.06 1.06 0 0 0-1.001 0L9.78 26.76c-.92.505-1.926-.518-1.392-1.42zM16 5.106a3.293 3.293 0 0 1 3.297 3.286A3.29 3.29 0 0 1 16 11.678a3.29 3.29 0 0 1-3.291-3.286 3.29 3.29 0 0 1 3.29-3.286"} />
    </svg>
  )
}
