import type { IconProps } from './types'

export function IconEnvelopeX({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"m19.28 13.78-1.97 1.97 1.97 1.97-1.06 1.06-1.97-1.97-1.97 1.97-1.06-1.06 1.97-1.97-1.97-1.97 1.06-1.06 1.97 1.97 1.97-1.97z"} />
      <path fill={"currentColor"} d={"M19 11h-1.5V7.79l-5.906 4.201a2.75 2.75 0 0 1-3.188 0L2.5 7.79v5.961c0 .69.56 1.25 1.25 1.25H12v1.5H3.75A2.75 2.75 0 0 1 1 13.75V3.5h18zM2.5 5.948l6.775 4.82a1.25 1.25 0 0 0 1.45 0l6.775-4.82V5h-15z"} />
    </svg>
  )
}
