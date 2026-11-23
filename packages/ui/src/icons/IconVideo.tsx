import type { IconProps } from './types'

export function IconVideo({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M11.25 3.5c1.5 0 2.718 1.202 2.747 2.695l2.015-2.016C17.114 3.076 19 3.857 19 5.416v9.175c0 1.557-1.883 2.338-2.986 1.238l-2.018-2.012A2.747 2.747 0 0 1 11.25 16.5h-7.5A2.75 2.75 0 0 1 1 13.75v-7.5A2.75 2.75 0 0 1 3.75 3.5zM3.75 5c-.69 0-1.25.56-1.25 1.25v7.5c0 .69.56 1.25 1.25 1.25h7.5c.69 0 1.25-.56 1.25-1.25v-7.5c0-.69-.56-1.25-1.25-1.25zm13.75.416a.25.25 0 0 0-.427-.177L14 8.313v3.39l3.073 3.065a.25.25 0 0 0 .427-.177z"} clipRule={"evenodd"} />
    </svg>
  )
}
