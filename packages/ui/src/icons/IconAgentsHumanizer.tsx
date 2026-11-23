import type { IconProps } from './types'

export function IconAgentsHumanizer({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--color-icon-agent-default)"} d={"M9.606 8.711a2.939 2.939 0 1 0 0-5.878 2.939 2.939 0 0 0 0 5.878"} />
      <path fill={"var(--color-icon-agent-default)"} fillRule={"evenodd"} d={"M7.441 9.768c1-.108 3.33-.108 4.33 0 1.577.167 2.952 1.368 3.322 2.983h-.015c.181.774.37 2.208.514 3.446a.715.715 0 0 1-.716.803H4.32a.715.715 0 0 1-.716-.803c.152-1.231.34-2.665.514-3.446.362-1.615 1.744-2.816 3.322-2.983m4.452 1.976c-.615-.593-1.803-.072-2.28.79-.478-.855-1.658-1.383-2.28-.79-.666.645-.247 1.687.607 2.512a11 11 0 0 0 1.47 1.216.35.35 0 0 0 .405 0c.283-.188.818-.593 1.47-1.216.854-.825 1.274-1.867.608-2.512"} clipRule={"evenodd"} />
    </svg>
  )
}
