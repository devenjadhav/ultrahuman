import type { IconProps } from './types'

export function IconTextBold({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M11.8 3.09a3.925 3.925 0 0 1 2.9 6.566 4.157 4.157 0 0 1-2.667 7.346H4.61V3.09zm0 7.849H6.86v3.813h5.173a1.907 1.907 0 1 0 0-3.815h-.194zM6.86 8.688h4.957A1.674 1.674 0 0 0 11.8 5.34H6.86z"} clipRule={"evenodd"} />
    </svg>
  )
}
