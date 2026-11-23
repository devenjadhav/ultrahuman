import type { IconProps } from './types'

export function IconAppsWellfound({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"#000"} d={"M2.918 14.813 0 5.042h2.71l1.722 7.021 1.876-7.022H9.03l1.876 7.022 1.712-7.022h2.71l-2.952 9.772H9.49L7.669 7.76l-1.865 7.054z"} />
      <path fill={"#EA2C00"} d={"M18.42 14.933c.867 0 1.58-.739 1.58-1.641s-.702-1.641-1.58-1.641c-.866 0-1.58.739-1.58 1.64 0 .903.714 1.642 1.58 1.642M18.42 8.216c.867 0 1.58-.74 1.58-1.641 0-.902-.702-1.642-1.58-1.642-.866 0-1.58.74-1.58 1.642s.714 1.641 1.58 1.641"} />
    </svg>
  )
}
