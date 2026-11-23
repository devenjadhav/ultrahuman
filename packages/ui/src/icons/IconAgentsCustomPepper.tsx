import type { IconProps } from './types'

export function IconAgentsCustomPepper({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M16.648 4.61a5.75 5.75 0 0 1 1.581 7.513c-.76 1.315-2.766 3.62-5.743 4.956C9.489 18.424 5.542 18.767 1 16.217v-1.444c4.687-2.857 5.875-5.984 7.27-8.4a5.75 5.75 0 0 1 6.974-2.519c.31.14.78.348 1.404.756"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M12.997 0a3.75 3.75 0 0 1 3.649 4.608l.002.002.073.055a5.7 5.7 0 0 1 1.155 1.168 5.75 5.75 0 0 1 .458 6.098c-.52.407-1.326.79-2.447.827l.012-.012a3.745 3.745 0 0 1-3.86-4.277 3.75 3.75 0 0 1-2.67-.628v-.017c-.293-.203-.79-.737-1.033-1.559a5.75 5.75 0 0 1 4.704-2.763l.015-.001a5.7 5.7 0 0 1 2.164.344l.022.008q.004-.05.006-.103a2.25 2.25 0 0 0-2.25-2.25z"} />
    </svg>
  )
}
