import type { IconProps } from './types'

export function IconAgentsCustomDatabase({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M10 2.25c1.748 0 3.368.353 4.578.958C15.744 3.791 16.75 4.734 16.75 6v8.275c0 1.228-1.062 2.094-2.197 2.61-1.204.546-2.814.865-4.553.865s-3.349-.319-4.553-.865c-1.136-.516-2.197-1.382-2.197-2.61V6c0-1.266 1.006-2.21 2.172-2.792 1.21-.605 2.83-.958 4.578-.958"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M16.75 9.926c0 1.277-.993 2.24-2.165 2.841-1.213.62-2.834.983-4.585.983s-3.372-.362-4.584-.983c-1.173-.6-2.166-1.564-2.166-2.84V6c0 1.266 1.006 2.21 2.172 2.792 1.21.605 2.83.958 4.578.958s3.368-.353 4.578-.958C15.744 8.209 16.75 7.266 16.75 6z"} />
    </svg>
  )
}
