import type { IconProps } from './types'

export function IconShieldCheck({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M14.78 7.53 9.31 13H8.19l-2.47-2.47 1.06-1.06 1.97 1.97 4.97-4.97z"} />
      <path fill={"currentColor"} d={"M10 1.5c4.02 0 6.774 1.382 7.729 2.172l.271.225v8.553a2.75 2.75 0 0 1-1.189 2.264l-5.25 3.62a2.75 2.75 0 0 1-3.123 0l-5.25-3.62A2.75 2.75 0 0 1 2 12.45V3.897l.271-.225C3.226 2.882 5.98 1.5 10 1.5M10 3C6.686 3 4.416 4.025 3.5 4.63v7.82c0 .41.202.795.54 1.029l5.25 3.62a1.25 1.25 0 0 0 1.42 0l5.25-3.62a1.25 1.25 0 0 0 .54-1.029V4.63C15.584 4.026 13.314 3 10 3"} />
    </svg>
  )
}
