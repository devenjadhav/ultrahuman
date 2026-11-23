import type { IconProps } from './types'

export function IconSnippets({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M12.817 1.557a2.626 2.626 0 0 1 2.625 2.626v3.502L18.2 9.276v1.472l-2.758 1.592v3.503a2.626 2.626 0 0 1-2.625 2.626h-1.344v-1.5h1.344c.622 0 1.125-.505 1.125-1.126v-4.368l2.533-1.463-2.158-1.245-.375-.216V4.183c0-.622-.503-1.126-1.125-1.126h-1.344v-1.5zM8.527 3.044H7.183c-.622 0-1.125.504-1.125 1.126v4.368l-.375.216-2.158 1.245 2.533 1.463v4.368c0 .622.503 1.126 1.125 1.126h1.344v1.5H7.183a2.626 2.626 0 0 1-2.625-2.626v-3.503L1.8 10.735V9.264l2.758-1.592V4.17a2.626 2.626 0 0 1 2.625-2.626h1.344z"} />
    </svg>
  )
}
