import { useId } from 'react'
import type { IconProps } from './types'

export function IconSparklesGradient({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 16 16"} fill={"none"} width={size ?? 16} height={size ?? 16} {...props} aria-hidden="true" focusable="false">
      <path d={"M4.0002 9.9999C4.0002 11.1045 4.89563 11.9999 6.0002 11.9999V12.7999C4.89563 12.7999 4.0002 13.6953 4.0002 14.7999H3.2002C3.2002 13.6953 2.30477 12.7999 1.2002 12.7999V11.9999C2.30477 11.9999 3.2002 11.1045 3.2002 9.9999H4.0002Z"} fill={"url(#" + id + "-paint0_linear_26309_46183)"} />
      <path d={"M9.80019 0.399902C9.80019 3.60315 12.3969 6.1999 15.6002 6.1999V7.3999C12.3969 7.3999 9.80019 9.99665 9.80019 13.1999H8.60019C8.60019 9.99665 6.00345 7.3999 2.8002 7.3999V6.1999C6.00345 6.1999 8.60019 3.60315 8.60019 0.399902H9.80019ZM9.20019 3.23584C8.49652 4.82149 7.22179 6.09623 5.63613 6.7999C7.222 7.50367 8.49658 8.77879 9.20019 10.3647C9.9039 8.77857 11.1789 7.50361 12.765 6.7999C11.1791 6.09629 9.90396 4.82171 9.20019 3.23584Z"} fill={"url(#" + id + "-paint1_linear_26309_46183)"} />
      <defs>
        <linearGradient x1={"17.4908"} y1={"14.3332"} x2={"-1.14414"} y2={"3.29719"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#9E7BE0"} />
          <stop offset={"1"} stopColor={"#8DCAF2"} />
        </linearGradient>
      </defs>
    </svg>
  )
}
