import type { IconProps } from './types'

export function IconAgentsCustomPuzzle({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M9.25 1a3.5 3.5 0 0 1 3.354 4.5H14a2.75 2.75 0 0 1 2.75 2.75v8A2.75 2.75 0 0 1 14 19H4.5a2.75 2.75 0 0 1-2.75-2.75v-1.067c0-.554.347-.942.693-1.138.3-.17.679-.247 1.05-.176l.158.04q.284.09.599.091a2 2 0 1 0-.599-3.91c-.42.132-.865.059-1.208-.135-.346-.196-.693-.584-.693-1.138V8.25A2.75 2.75 0 0 1 4.5 5.5h1.396A3.497 3.497 0 0 1 9.25 1"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M10.75 1a3.5 3.5 0 0 1 3.465 3.004h.277a3.75 3.75 0 0 1 3.75 3.75V8.1q.006.075.008.15v8c0 1.519-1.481 2.75-3 2.75H14a2.75 2.75 0 0 0 2.75-2.75v-8A2.75 2.75 0 0 0 14 5.5h-1.396A3.497 3.497 0 0 0 9.25 1z"} />
    </svg>
  )
}
