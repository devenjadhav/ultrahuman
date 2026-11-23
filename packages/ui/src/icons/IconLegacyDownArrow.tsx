import type { IconProps } from './types'

export function IconLegacyDownArrow({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 9 10"} fill={"none"} width={size ?? "9"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <path d={"M0.600098 4.84061L4.41304 8.69592L8.22599 4.84061M4.41304 8.42054L4.41304 0.709923"} stroke={"currentColor"} />
    </svg>
  )
}
