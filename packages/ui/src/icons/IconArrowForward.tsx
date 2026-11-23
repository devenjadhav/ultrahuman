import type { IconProps } from './types'

export function IconArrowForward({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M18.194 6.806a2.75 2.75 0 0 1 0 3.888l-4.586 4.586-1.06-1.06 4.586-4.586q.063-.064.114-.134H9.95c-1.516 0-2.594 0-3.426.09-.817.09-1.308.258-1.684.531a3.3 3.3 0 0 0-.719.719c-.273.375-.441.869-.53 1.696-.09.84-.091 1.93-.091 3.464H2c0-1.5-.001-2.685.1-3.624.102-.952.316-1.742.807-2.418a4.8 4.8 0 0 1 1.051-1.05c.675-.491 1.46-.706 2.405-.808.931-.101 2.104-.1 3.587-.1h7.298a1 1 0 0 0-.114-.134L12.548 3.28l1.06-1.06z"} />
    </svg>
  )
}
