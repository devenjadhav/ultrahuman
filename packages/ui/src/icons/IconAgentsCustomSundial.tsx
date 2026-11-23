import type { IconProps } from './types'

export function IconAgentsCustomSundial({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M19 13.5c0 1.694-1.186 3.084-2.792 4.009C14.582 18.445 12.385 19 10 19s-4.582-.555-6.208-1.491C2.186 16.584 1 15.194 1 13.5s1.186-3.084 2.792-4.009C5.418 8.555 7.615 8 10 8s4.582.555 6.208 1.491C17.814 10.416 19 11.806 19 13.5"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M9.794 1.028a.75.75 0 0 1 .844.326L15.45 9.11l-4.92 4.921a.75.75 0 0 1-1.281-.53V1.75a.75.75 0 0 1 .544-.722M3.5 14.25H1.082A3.6 3.6 0 0 1 1 13.5c0-.257.03-.507.082-.75H3.5zM10.75 18.98q-.372.019-.75.02-.378-.001-.75-.02V16.5h1.5zM18.918 12.75c.052.243.082.493.082.75s-.03.507-.082.75H16.5v-1.5z"} />
    </svg>
  )
}
