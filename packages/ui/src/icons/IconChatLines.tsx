import type { IconProps } from './types'

export function IconChatLines({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M15 11.476H5v-1.5h10zM15 8.476H5v-1.5h10z"} />
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M16.25 2A2.75 2.75 0 0 1 19 4.75v9a2.75 2.75 0 0 1-2.75 2.75H15v2l-1.126.65-4.576-2.65H3.75A2.75 2.75 0 0 1 1 13.75v-9A2.75 2.75 0 0 1 3.75 2zM3.75 3.5c-.69 0-1.25.56-1.25 1.25v9c0 .69.56 1.25 1.25 1.25h5.951l.175.1 3.624 2.098V15h2.75c.69 0 1.25-.56 1.25-1.25v-9c0-.69-.56-1.25-1.25-1.25z"} clipRule={"evenodd"} />
    </svg>
  )
}
