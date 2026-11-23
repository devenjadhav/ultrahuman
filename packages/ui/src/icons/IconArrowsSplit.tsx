import type { IconProps } from './types'

export function IconArrowsSplit({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M8 2.5V4H4.56l4.112 4.11c.89.89 1.456 1.445 1.81 2.14q.17.334.286.69c.24.741.232 1.535.232 2.792V18.5H9.5v-4.768c0-1.354-.009-1.866-.16-2.33a3 3 0 0 0-.194-.47c-.222-.434-.578-.803-1.536-1.76L3.5 5.06V8.5H2V4.75c0-.347.08-.675.22-.969l.004-.006c.22-.459.592-.83 1.051-1.051l.005-.004h.001c.294-.14.622-.22.969-.22zM15.75 2.5c.347 0 .674.08.968.22h.002l.004.004c.459.22.83.592 1.051 1.051l.005.005-.002.001c.14.294.222.622.222.969V8.5h-1.5V5.06l-4.47 4.47-1.06-1.06L15.44 4H12V2.5z"} />
    </svg>
  )
}
