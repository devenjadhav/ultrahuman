import type { IconProps } from './types'

export function IconTrophy({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M19 2.5v3.75A2.75 2.75 0 0 1 16.25 9h-.257c-.01.575-.038 1.013-.136 1.404a4.75 4.75 0 0 1-3.453 3.453c-.446.112-.952.137-1.654.142V17h4.75v1.5h-11V17h4.75v-3.001c-.702-.005-1.208-.03-1.654-.142a4.75 4.75 0 0 1-3.453-3.453c-.098-.391-.127-.829-.136-1.404H3.75A2.75 2.75 0 0 1 1 6.25V2.5zM5.5 8c0 1.207.006 1.674.098 2.04a3.25 3.25 0 0 0 2.362 2.362c.366.092.833.098 2.04.098s1.674-.006 2.04-.098a3.25 3.25 0 0 0 2.362-2.362c.092-.366.098-.833.098-2.04V4h-9zm-3-4v2.25c0 .69.56 1.25 1.25 1.25H4V4zM16 7.5h.25c.69 0 1.25-.56 1.25-1.25V4H16z"} />
    </svg>
  )
}
