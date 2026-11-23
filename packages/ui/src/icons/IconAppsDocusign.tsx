import type { IconProps } from './types'

export function IconAppsDocusign({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"#4C00FF"} d={"M13.643 13.779v4.312c0 .226-.183.409-.41.409H1.91a.41.41 0 0 1-.409-.41V6.768c0-.227.183-.41.41-.41h4.3v7.012c0 .227.182.41.408.41z"} />
      <path fill={"#FF5252"} d={"M18.5 7.563c0 3.623-2.115 6.071-4.718 6.08V9.078a.47.47 0 0 0-.148-.348l-2.367-2.37a.5.5 0 0 0-.349-.147h-4.56V1.909c0-.226.182-.409.408-.409h6.38c3.03-.009 5.354 2.43 5.354 6.063"} />
      <path fill={"#000"} d={"M13.498 8.82a.48.48 0 0 1 .145.342v4.48H6.759a.4.4 0 0 1-.402-.401V6.357h4.476c.128 0 .256.051.341.146z"} />
    </svg>
  )
}
