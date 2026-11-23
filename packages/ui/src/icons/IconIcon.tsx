import { useId } from 'react'
import type { IconProps } from './types'

export function IconIcon({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 12 12"} fill={"none"} width={size ?? "12"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <path d={"M2.94492 4.79484C2.67064 6.11867 2.00738 7.54528 0.791622 7.93003C0.737779 7.94707 0.737779 8.05293 0.791622 8.06997C2.00738 8.45472 2.67064 9.88133 2.94492 11.2052C2.95637 11.2605 3.04363 11.2605 3.05508 11.2052C3.32936 9.88133 3.99262 8.45472 5.20838 8.06997C5.26222 8.05293 5.26222 7.94707 5.20838 7.93003C3.99262 7.54528 3.32936 6.11867 3.05508 4.79484C3.04363 4.73954 2.95637 4.73954 2.94492 4.79484Z"} fill={"url(#" + id + "-paint0_radial_998_58343)"} />
      <path d={"M9.44334 3.81624C9.21951 4.91826 8.70141 6.08577 7.77013 6.42704C7.71772 6.44624 7.71772 6.55376 7.77013 6.57297C8.70141 6.91423 9.21951 8.08174 9.44334 9.18376C9.45471 9.23971 9.54529 9.23971 9.55666 9.18376C9.78049 8.08174 10.2986 6.91423 11.2299 6.57297C11.2823 6.55376 11.2823 6.44624 11.2299 6.42704C10.2986 6.08577 9.78049 4.91826 9.55666 3.81624C9.54529 3.76029 9.45471 3.76029 9.44334 3.81624Z"} fill={"url(#" + id + "-paint1_radial_998_58343)"} />
      <path d={"M5.69218 0.331687C5.49367 1.32115 5.04748 2.35727 4.25628 2.67529C4.20492 2.69593 4.20492 2.80407 4.25628 2.82471C5.04748 3.14273 5.49367 4.17885 5.69218 5.16831C5.70349 5.22469 5.79651 5.22469 5.80782 5.16831C6.00633 4.17885 6.45252 3.14273 7.24372 2.82471C7.29508 2.80407 7.29508 2.69593 7.24372 2.67529C6.45252 2.35727 6.00633 1.32115 5.80782 0.331687C5.79651 0.275311 5.70349 0.275311 5.69218 0.331687Z"} fill={"url(#" + id + "-paint2_radial_998_58343)"} />
      <defs>
        <radialGradient id={"" + id + "-paint0_radial_998_58343"} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(3 8) rotate(90) scale(3.97727 2.84091)"}>
          <stop stopColor={"#FFD758"} />
          <stop offset={"0.5"} stopColor={"#FFC612"} />
          <stop offset={"1"} stopColor={"#FFA012"} />
        </radialGradient>
        <radialGradient id={"" + id + "-paint1_radial_998_58343"} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(9.5 6.5) rotate(90) scale(3.40909 2.27273)"}>
          <stop stopColor={"#FFD758"} />
          <stop offset={"0.5"} stopColor={"#FFC612"} />
          <stop offset={"1"} stopColor={"#FFA012"} />
        </radialGradient>
        <radialGradient id={"" + id + "-paint2_radial_998_58343"} cx={"0"} cy={"0"} r={"1"} gradientUnits={"userSpaceOnUse"} gradientTransform={"translate(5.75 2.75) rotate(90) scale(3.125 1.98864)"}>
          <stop stopColor={"#FFD758"} />
          <stop offset={"0.5"} stopColor={"#FFC612"} />
          <stop offset={"1"} stopColor={"#FFA012"} />
        </radialGradient>
      </defs>
    </svg>
  )
}
