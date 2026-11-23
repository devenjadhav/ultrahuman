import type { IconProps } from './types'

export function IconBolt({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"none"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M8.64458 1.26508C9.34726 0.605437 10.5241 1.255 10.2954 2.2307L9.4477 5.84789H14L14.4461 6.84867L7.42661 14.6643C6.73516 15.4339 5.4727 14.7748 5.70864 13.7674L6.55708 10.1455H2.00005L1.55396 9.14398L8.57817 1.33305L8.64458 1.26508ZM3.34614 8.94555H8.07036L7.05474 13.2807L12.6547 7.04789H7.93364L8.94927 2.71508L3.34614 8.94555Z"} />
    </svg>
  )
}
