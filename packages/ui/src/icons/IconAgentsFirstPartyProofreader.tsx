import type { IconProps } from './types'

export function IconAgentsFirstPartyProofreader({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-logo-grammarly-primary)"} d={"M1 10.145a9 9 0 0 1 9-9c4.972 0 9 4.029 9 9a9 9 0 0 1-7.185 8.817 9 9 0 0 1-1.812.183H1z"} />
      <path fill={"var(--origin-color-logo-grammarly-light)"} d={"m12.154 9.317-.956 1.655h3.345c-.524 2.877-3.724 4.836-6.922 3.179a3.77 3.77 0 0 1-1.61-1.594c-1.839-3.502.674-7.026 3.99-7.026 1.368 0 2.599.599 3.445 1.548l.857-1.485a6.23 6.23 0 0 0-4.744-1.699c-3.128.216-5.665 2.809-5.817 5.94a6.27 6.27 0 0 0 6.257 6.575c3.557 0 6.267-2.812 6.267-6.267 0-.281-.022-.556-.057-.826z"} />
    </svg>
  )
}
