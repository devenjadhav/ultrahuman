import type { IconProps } from './types'

export function IconAppsLever({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"#AFAFAF"} d={"M13.587 14.612a.613.613 0 0 1 .827 0l3.158 2.947c.228.213.152.386-.166.386h-6.81c-.32 0-.396-.172-.167-.386z"} />
      <path fill={"#D9D9D9"} d={"M2.07 17.804 17.07 2.745c.167.17.304.348.335.502l.578 2.856c.065.322-.073.77-.308 1.003L7.143 17.524c-.236.232-.695.42-1.027.42l-3.799.05c-.165 0-.16-.05-.247-.19"} />
      <path fill={"#AFAFAF"} d={"M2 17.534v-3.687c0-.332.188-.793.42-1.029l10.393-10.56c.232-.236.68-.374 1-.308l2.85.579a.9.9 0 0 1 .448.26L2.16 17.944a.6.6 0 0 1-.16-.411"} />
    </svg>
  )
}
