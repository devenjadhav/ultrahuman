import { useId } from 'react'
import type { IconProps } from './types'

export function IconIllustrationSpotHighwayMileMarker({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 100 100"} stroke={"transparent"} width={size ?? 100} height={size ?? 100} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-spot-illustration-fill-secondary)"} stroke={"var(--origin-color-spot-illustration-outline-default)"} strokeWidth={"2"} d={"M27.536 1.897a288 288 0 0 1 44.83-.047h.001c13.722 1.077 24.64 11.962 25.736 25.685l.209 2.8a288.5 288.5 0 0 1-.16 42.03l-.002.002c-1.078 13.722-11.962 24.64-25.685 25.736h-.001a288 288 0 0 1-44.83.047h-.001C14.126 97.09 3.335 86.526 1.956 73.106l-.058-.641a288 288 0 0 1-.05-44.83l.002-.002C2.928 13.896 13.812 2.977 27.536 1.898z"} />
      <rect width={"94"} height={"94"} x={"3"} y={"3"} fill={"url(#" + id + "-arkera)"} rx={"30"} />
      <path fill={"var(--origin-color-spot-illustration-fill-default)"} d={"M27.615 2.893a287.3 287.3 0 0 1 44.674-.047c13.233 1.04 23.76 11.537 24.817 24.769q.35 4.416.562 8.837-.26-.039-.52-.078l-.297 1.974C82.694 36.206 66.799 35.004 50 35.004c-3.526 0-7.012.056-10.45.16C43.06 46.31 42.34 72.489 25.696 96 21.797 95.167 13 92 9 86c-5-7.5-5.5-13-5.5-17 0-3.2-.333-10.858-.5-14.288 13.846-3.217 24.788-9.005 27.365-19.148-9.392.54-18.355 1.46-26.717 2.708l-.296-1.974q-.522.076-1.041.156.201-4.375.535-8.744c1.04-13.249 11.537-23.777 24.77-24.818"} />
      <path fill={"var(--origin-color-spot-illustration-border-secondary)"} d={"m15.628 61.541.512.86a92 92 0 0 1-7.908 4.181l-.852-1.81a90 90 0 0 0 7.735-4.09zm14.363-10.57c-1.746 2.192-3.915 4.313-6.452 6.346l-1.25-1.56c2.443-1.959 4.5-3.977 6.138-6.031zM35 38.25c0 1.561-.226 3.11-.662 4.64l-1.923-.55q.584-2.04.585-4.09z"} />
      <path stroke={"var(--origin-color-spot-illustration-border-default)"} strokeWidth={"2"} d={"M67.5 82v14.5"} />
      <path fill={"var(--origin-color-spot-illustration-fill-secondary)"} stroke={"var(--origin-color-spot-illustration-border-default)"} strokeWidth={"2"} d={"M55 27.5c0-4.198 0-6.297.768-7.92a8 8 0 0 1 3.812-3.812C61.204 15 63.302 15 67.5 15s6.296 0 7.92.768a8 8 0 0 1 3.812 3.812C80 21.204 80 23.302 80 27.5v45c0 4.198 0 6.296-.768 7.92a8 8 0 0 1-3.812 3.812C73.796 85 71.698 85 67.5 85s-6.297 0-7.92-.768a8 8 0 0 1-3.812-3.812C55 78.796 55 76.698 55 72.5z"} />
      <path fill={"var(--origin-color-spot-illustration-fill-default)"} fillRule={"evenodd"} d={"M67.497 66.2q1.834 0 2.758 1.246t.924 3.738q0 2.49-.924 3.738-.924 1.232-2.758 1.232-1.833 0-2.758-1.246-.924-1.246-.924-3.738t.924-3.724q.924-1.245 2.758-1.246m0 1.554q-1.008 0-1.414.854-.392.855-.392 2.562 0 1.695.392 2.562.405.868 1.414.868t1.4-.854q.406-.855.406-2.562 0-1.694-.406-2.562-.391-.868-1.4-.868M67.497 52.2q1.834 0 2.758 1.246t.924 3.738q0 2.49-.924 3.738-.924 1.232-2.758 1.232-1.833 0-2.758-1.246-.924-1.246-.924-3.738t.924-3.724q.924-1.245 2.758-1.246m0 1.554q-1.008 0-1.414.854-.392.855-.392 2.562 0 1.695.392 2.562.405.868 1.414.868t1.4-.854q.406-.855.406-2.562 0-1.694-.406-2.562-.391-.868-1.4-.868M67.497 38.2q1.834 0 2.758 1.246t.924 3.738q0 2.49-.924 3.738-.924 1.232-2.758 1.232-1.833 0-2.758-1.246-.924-1.246-.924-3.738t.924-3.724q.924-1.245 2.758-1.246m0 1.554q-1.008 0-1.414.854-.392.855-.392 2.562 0 1.695.392 2.562.405.868 1.414.868t1.4-.854q.406-.855.406-2.562 0-1.694-.406-2.562-.391-.868-1.4-.868"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-spot-illustration-fill-default)"} d={"M67.735 24.2q1.485 0 2.38.728.91.727.91 2.044 0 .742-.294 1.344-.294.588-.797 1.078-.49.49-1.317 1.162l-2.128 1.708h4.76V34h-7.364v-1.624l3.724-3.01q.798-.659 1.176-1.148.392-.504.392-1.092 0-.601-.448-.966-.434-.378-1.19-.378-.883 0-1.414.518-.531.504-.56 1.511h-1.82q.014-1.161.546-1.973a3.4 3.4 0 0 1 1.442-1.218q.897-.42 2.002-.42"} />
      <path stroke={"var(--origin-color-spot-illustration-border-default)"} strokeWidth={"2"} d={"M27.694 3.89a286 286 0 0 1 44.519-.046v-.001c12.742 1.002 22.88 11.111 23.896 23.851a286 286 0 0 1 .048 44.516c-1.001 12.744-11.11 22.883-23.851 23.9a286 286 0 0 1-44.519.046c-12.743-1.002-22.88-11.11-23.896-23.85a286 286 0 0 1-.048-44.516c1.001-12.76 11.11-22.898 23.85-23.9z"} />
      <defs>
        <pattern id={"" + id + "-arkera"} width={"9.895"} height={"9.895"} patternUnits={"userSpaceOnUse"}>
          <circle cx={"8.391"} cy={"1.358"} r={"0.75"} fill={"var(--origin-color-spot-illustration-fill-default)"} />
          <circle cx={"0.973"} cy={"3.83"} r={"0.75"} fill={"var(--origin-color-spot-illustration-fill-default)"} />
          <circle cx={"3.446"} cy={"6.307"} r={"0.75"} fill={"var(--origin-color-spot-illustration-fill-default)"} />
          <circle cx={"5.922"} cy={"8.779"} r={"0.75"} fill={"var(--origin-color-spot-illustration-fill-default)"} />
          <circle cx={"2.211"} cy={"0.119"} r={"0.75"} fill={"var(--origin-color-spot-illustration-fill-default)"} />
          <circle cx={"2.211"} cy={"10.014"} r={"0.75"} fill={"var(--origin-color-spot-illustration-fill-default)"} />
          <circle cx={"4.684"} cy={"2.596"} r={"0.75"} fill={"var(--origin-color-spot-illustration-fill-default)"} />
          <circle cx={"7.16"} cy={"5.072"} r={"0.75"} fill={"var(--origin-color-spot-illustration-fill-default)"} />
          <circle cx={"-0.265"} cy={"7.545"} r={"0.75"} fill={"var(--origin-color-spot-illustration-fill-default)"} />
          <circle cx={"9.629"} cy={"7.545"} r={"0.75"} fill={"var(--origin-color-spot-illustration-fill-default)"} />
        </pattern>
      </defs>
    </svg>
  )
}
