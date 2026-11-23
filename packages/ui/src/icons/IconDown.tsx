import type { IconProps } from './types'

export function IconDown({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"none"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path d={"M4.86225 7.13794C4.6019 6.87759 4.6019 6.45558 4.86225 6.19523C5.12261 5.93494 5.54463 5.9349 5.80496 6.19523L8.00027 8.39055L10.1956 6.19523L10.2464 6.14966C10.5082 5.93615 10.8942 5.95118 11.1383 6.19523C11.3824 6.43929 11.3974 6.82531 11.1839 7.08716L11.1383 7.13794L8.47163 9.80461C8.21128 10.065 7.78927 10.065 7.52892 9.80461L4.86225 7.13794Z"} fill={"currentColor"} />
    </svg>
  )
}
