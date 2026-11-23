import type { IconProps } from './types'

export function IconAppsFigma({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"#24CB71"} d={"M4.429 14.964a3.036 3.036 0 0 1 3.035-3.036H10.5v3.036a3.036 3.036 0 0 1-6.071 0"} />
      <path fill={"#FF7237"} d={"M10.5 1v6.071h2.429c1.34 0 2.428-1.359 2.428-3.035S14.27 1 12.93 1z"} />
      <path fill={"#00B6FF"} d={"M12.929 11.929a2.429 2.429 0 1 0 0-4.857 2.429 2.429 0 0 0 0 4.857"} />
      <path fill={"#FF3737"} d={"M4.429 4.036A3.036 3.036 0 0 0 7.464 7.07H10.5V1H7.464a3.036 3.036 0 0 0-3.036 3.036"} />
      <path fill={"#874FFF"} d={"M4.429 9.5c0 1.341 1.359 2.429 3.035 2.429H10.5V7.072H7.464c-1.676 0-3.036 1.087-3.036 2.428"} />
    </svg>
  )
}
