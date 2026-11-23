import type { IconProps } from './types'

export function IconAgentsCustomCompass({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} fillRule={"evenodd"} d={"M10.548 1.75c1.431 0 2.566 0 3.467.097.914.099 1.677.307 2.334.784a4.6 4.6 0 0 1 1.02 1.02c.477.657.685 1.42.784 2.334.098.901.097 2.036.097 3.467v1.096c0 1.431 0 2.566-.097 3.467-.099.914-.307 1.677-.784 2.334a4.6 4.6 0 0 1-1.02 1.02c-.657.477-1.42.685-2.334.784-.901.098-2.036.097-3.467.097H9.452c-1.431 0-2.566 0-3.467-.097-.914-.099-1.677-.307-2.334-.784a4.6 4.6 0 0 1-1.02-1.02c-.477-.657-.685-1.42-.784-2.334-.098-.901-.097-2.036-.097-3.467V9.452c0-1.431 0-2.566.097-3.467.099-.914.307-1.677.784-2.334a4.6 4.6 0 0 1 1.02-1.02c.657-.477 1.42-.685 2.334-.784.901-.098 2.036-.097 3.467-.097z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-agent-default)"} fillRule={"evenodd"} d={"m14.627 5.911-2.415 6.081-5.796 3.038-1.045-.941 2.415-6.081 5.796-3.038zM10 8.75a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5"} clipRule={"evenodd"} />
    </svg>
  )
}
