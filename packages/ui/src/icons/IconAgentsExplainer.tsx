import type { IconProps } from './types'

export function IconAgentsExplainer({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--color-icon-agent-default)"} d={"M7.2 11.4a.7.7 90 1 1 0 1.4h-.7a.7.7 90 1 1 0-1.4zm0-2.8a.7.7 90 1 1 0 1.4h-.7a.7.7 90 1 1 0-1.4zm0-2.8a.7.7 90 0 1 0 1.4h-.7a.7.7 90 0 1 0-1.4zm6.3 2.8a.7.7 90 1 1 0 1.4h-.7a.7.7 90 1 1 0-1.4zm0-2.8a.7.7 90 1 1 0 1.4h-.7a.7.7 90 1 1 0-1.4z"} />
      <path fill={"var(--color-icon-agent-default)"} fillRule={"evenodd"} d={"M8.6 3c.539 0 1.029.21 1.4.539A2.1 2.1 90 0 1 11.4 3h3.5A2.1 2.1 90 0 1 17 5.1v8.4a2.1 2.1 90 0 1-2.1 2.1h-4.2v.7a.7.7 90 1 1-1.4 0v-.7H5.1A2.1 2.1 90 0 1 3 13.5V5.1A2.1 2.1 90 0 1 5.1 3zM5.1 4.4a.7.7 90 0 0-.7.7v8.4a.7.7 90 0 0 .7.7h4.2V5.1a.7.7 90 0 0-.7-.7zm6.3 0a.7.7 90 0 0-.7.7v9.1h4.2a.7.7 90 0 0 .7-.7V5.1a.7.7 90 0 0-.7-.7z"} clipRule={"evenodd"} />
    </svg>
  )
}
