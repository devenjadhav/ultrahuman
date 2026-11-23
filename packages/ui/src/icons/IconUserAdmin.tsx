import type { IconProps } from './types'

export function IconUserAdmin({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M10 4.994a3 3 0 1 1 0 6.001 3 3 0 0 1 0-6m0 1.5a1.5 1.5 0 1 0 0 3.001 1.5 1.5 0 0 0 0-3"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M8.799 1.322a2.4 2.4 0 0 1 2.402 0l5.71 3.295c.742.43 1.2 1.223 1.2 2.082v6.591c0 .859-.458 1.652-1.2 2.081l-5.71 3.296a2.4 2.4 0 0 1-2.402 0l-5.71-3.296a2.4 2.4 0 0 1-1.2-2.08V6.698c0-.859.458-1.652 1.2-2.081zm2.085 12.54a1.25 1.25 0 0 0-1.768 0l-2.064 2.063 2.497 1.442c.28.162.623.162.902 0l2.497-1.442zm-.433-11.24a.9.9 0 0 0-.902 0l-5.71 3.295a.9.9 0 0 0-.45.782v6.591c0 .323.172.62.45.782l1.868 1.077L8.056 12.8a2.75 2.75 0 0 1 3.89 0l2.347 2.348 1.867-1.077a.9.9 0 0 0 .451-.782V6.7a.9.9 0 0 0-.45-.782z"} clipRule={"evenodd"} />
    </svg>
  )
}
