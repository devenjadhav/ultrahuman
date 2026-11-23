import type { IconProps } from './types'

export function IconInterfacePlus({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 24 24"} stroke={"transparent"} width={size ?? 24} height={size ?? 24} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--color-icon-base-default)"} fillRule={"evenodd"} d={"M12 5a.7.7 0 0 1 .7.7v5.6h5.6a.7.7 0 1 1 0 1.4h-5.6v5.6a.7.7 0 1 1-1.4 0v-5.6H5.7a.7.7 0 1 1 0-1.4h5.6V5.7A.7.7 0 0 1 12 5"} clipRule={"evenodd"} />
    </svg>
  )
}
