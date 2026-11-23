import type { IconProps } from './types'

export function IconAppsMonochromePipedrive({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-neutral-40)"} d={"M8.4 8.041c0 1.515.769 3.15 2.46 3.15 1.254 0 2.522-.98 2.522-3.172 0-1.922-.997-3.213-2.48-3.213-1.21 0-2.502.85-2.502 3.235M11.498 2c3.032 0 5.07 2.402 5.07 5.977 0 3.519-2.147 5.975-5.218 5.975-1.464 0-2.402-.627-2.892-1.08q.006.162.006.356V18H5.323V5.286c0-.185-.06-.243-.243-.243H4V2.259h2.636c1.214 0 1.524.617 1.583 1.093C8.712 2.8 9.733 2 11.498 2"} />
    </svg>
  )
}
