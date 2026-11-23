import type { IconProps } from './types'

export function IconLogoDocsMarkColorSecondary({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 32 32"} stroke={"transparent"} width={size ?? 32} height={size ?? 32} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-logo-superhuman-neutral)"} d={"M31.701 8.54a8.996 8.996 0 0 0-8.27-8.255A95 95 0 0 0 8.54.298a8.99 8.99 0 0 0-8.254 8.27A95 95 0 0 0 .298 23.46a8.996 8.996 0 0 0 8.27 8.254 95 95 0 0 0 14.892-.014 8.996 8.996 0 0 0 8.255-8.27c.383-4.957.38-9.934-.015-14.892"} />
      <path fill={"var(--origin-color-logo-superhuman-default)"} d={"M25.8 19.501c0 2.625 0 3.937-.67 4.857a3.5 3.5 0 0 1-.773.775c-.92.668-2.233.668-4.858.668-.489 0-.667-.713-.253-.974a18 18 0 0 0 5.58-5.58c.26-.413.973-.235.973.254"} />
      <path fill={"var(--origin-color-logo-superhuman-default)"} fillRule={"evenodd"} d={"M19.5 6.201c2.624 0 3.936 0 4.857.669.297.216.558.477.774.774.514.708.632 1.649.66 3.242-.58 7.969-6.945 14.332-14.915 14.906-1.588-.027-2.527-.145-3.234-.659a3.5 3.5 0 0 1-.774-.775c-.669-.92-.669-2.232-.669-4.857v-7c0-2.625 0-3.937.669-4.857a3.5 3.5 0 0 1 .774-.774c.92-.669 2.232-.669 4.857-.669zm-8.75 7.7a1.05 1.05 0 0 0 0 2.1h7a1.05 1.05 0 1 0 0-2.1zm0-4.2a1.05 1.05 0 0 0 0 2.1h10.5a1.05 1.05 0 1 0 0-2.1z"} clipRule={"evenodd"} />
    </svg>
  )
}
