import type { IconProps } from './types'

export function IconLegacyUpArrowInCircle({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"none"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M8 16C12.4183 16 16 12.4183 16 8C16 3.58172 12.4183 0 8 0C3.58172 0 0 3.58172 0 8C0 12.4183 3.58172 16 8 16Z"} fill={"red"} />
      <path d={"M7.55199 5.53913L7.55199 11.6357L8.35604 11.6357L8.35604 5.53913L10.4844 7.66747L10.7682 7.9513L11.3367 7.38283L11.0528 7.0982L8.23865 4.284L7.95401 4.00017L7.67018 4.284L4.85599 7.0982L4.57135 7.38283L5.13982 7.9513L5.42445 7.66747L7.55199 5.53913Z"} fill={"blue"} />
    </svg>
  )
}
