import type { IconProps } from './types'

export function IconLogoMailMarkColorSecondary({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 32 32"} stroke={"transparent"} width={size ?? 32} height={size ?? 32} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-logo-superhuman-neutral)"} d={"M31.701 8.54a8.996 8.996 0 0 0-8.27-8.255A95 95 0 0 0 8.54.298a8.99 8.99 0 0 0-8.254 8.27A95 95 0 0 0 .298 23.46a8.996 8.996 0 0 0 8.27 8.254 95 95 0 0 0 14.892-.014 8.996 8.996 0 0 0 8.255-8.27c.383-4.957.38-9.934-.015-14.892"} />
      <path fill={"var(--origin-color-logo-superhuman-default)"} d={"M27.2 18.1c0 2.624 0 3.937-.668 4.857a3.5 3.5 0 0 1-.774.774c-.92.668-2.232.669-4.857.669h-9.8c-2.625 0-3.938 0-4.858-.669a3.5 3.5 0 0 1-.774-.774c-.668-.92-.668-2.233-.668-4.857V14.11c0-.935 1.13-1.404 1.792-.742l5.695 5.695a5.25 5.25 0 0 0 7.425 0l5.695-5.696c.662-.661 1.793-.193 1.793.743z"} />
      <path fill={"var(--origin-color-logo-superhuman-default)"} d={"M27.2 8.666c0 .278-.11.545-.307.742l-8.418 8.419a3.5 3.5 0 0 1-4.95 0L5.109 9.409a1.05 1.05 0 0 1-.307-.743V8.65c0-.58.47-1.05 1.05-1.05h20.3c.58 0 1.05.47 1.05 1.05z"} />
    </svg>
  )
}
