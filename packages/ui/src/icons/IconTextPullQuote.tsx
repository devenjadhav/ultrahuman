import type { IconProps } from './types'

export function IconTextPullQuote({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M18 16.5H5V15h13zM18 12.5H5V11h13zM4.501 4l-.05.004a2.138 2.138 0 0 0-.923.316c-.306.194-.665.542-.868 1.211q.166-.03.34-.031a2 2 0 1 1-2 2v-.75c0-1.984.8-3.108 1.723-3.695a3.64 3.64 0 0 1 1.715-.553l.039-.002h.022zM10.001 4l-.05.004a2.138 2.138 0 0 0-.923.316c-.306.194-.665.542-.868 1.211q.165-.03.34-.031a2 2 0 1 1-2 2v-.75c0-1.984.8-3.108 1.723-3.695a3.64 3.64 0 0 1 1.714-.553l.04-.002h.022zM18 8.5h-5.5V7H18z"} />
    </svg>
  )
}
