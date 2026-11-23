// Origin SVG paths extracted from Superhuman build 38dcdc18d91b0a52a609.
import { useId } from 'react'
import type { SVGProps } from 'react'
type IconProps = SVGProps<SVGSVGElement> & { size?: number }

export function IconBold({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        fillRule={'evenodd'}
        d={
          'M11.8 3.09a3.925 3.925 0 0 1 2.9 6.566 4.157 4.157 0 0 1-2.667 7.346H4.61V3.09zm0 7.849H6.86v3.813h5.173a1.907 1.907 0 1 0 0-3.815h-.194zM6.86 8.688h4.957A1.674 1.674 0 0 0 11.8 5.34H6.86z'
        }
        clipRule={'evenodd'}
      />
    </svg>
  )
}

export function IconItalic({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={'M15.5 5h-3.18L9.24 16h3.26v1.5h-8V16h3.18l3.08-11H7.5V3.5h8z'}
      />
    </svg>
  )
}

export function IconUnderline({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'M16 18.5H4V17h12zM6.5 10.5c0 .24 0 .334.004.41a3.25 3.25 0 0 0 3.087 3.086C9.666 14 9.759 14 10 14s.334 0 .41-.004a3.25 3.25 0 0 0 3.086-3.087 10 10 0 0 0 .004-.409V3H15v7.5c0 .223 0 .362-.006.483a4.75 4.75 0 0 1-4.51 4.511c-.122.006-.26.006-.484.006s-.362 0-.483-.006a4.75 4.75 0 0 1-4.511-4.51C5 10.861 5 10.723 5 10.5V3h1.5z'
        }
      />
    </svg>
  )
}

export function IconStrikethrough({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'M18 9.5V11h-3.924c.688.588 1.174 1.385 1.174 2.483 0 1.372-.696 2.41-1.705 3.073-.985.647-2.264.944-3.545.944-1.28 0-2.56-.297-3.545-.944-1.009-.663-1.705-1.7-1.705-3.073V13h1.5v.483c0 .793.377 1.39 1.03 1.819.676.444 1.646.698 2.72.698s2.044-.254 2.72-.698c.653-.43 1.03-1.026 1.03-1.819 0-.697-.34-1.183-1.023-1.619-.53-.338-1.205-.604-1.97-.864H2V9.5zM10 2.5c1.281 0 2.513.298 3.447.959.962.68 1.566 1.722 1.566 3.058h-1.5c0-.829-.35-1.422-.932-1.833C11.972 4.253 11.073 4 10 4s-1.972.253-2.581.684c-.581.411-.932 1.004-.932 1.833 0 .627.276 1.081.826 1.483h-1.97a3.1 3.1 0 0 1-.356-1.483c0-1.336.604-2.378 1.566-3.058C7.487 2.798 8.719 2.5 10 2.5'
        }
      />
    </svg>
  )
}

export function IconLink({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'M8.5 6.5h-3c-.24 0-.334 0-.41.004A3.25 3.25 0 0 0 2.005 9.59 10 10 0 0 0 2 10c0 .24 0 .334.004.41a3.25 3.25 0 0 0 3.087 3.086c.075.004.168.004.409.004h3V15h-3c-.223 0-.362 0-.483-.006a4.75 4.75 0 0 1-4.511-4.51C.5 10.361.5 10.223.5 10s0-.362.006-.483a4.75 4.75 0 0 1 4.51-4.511C5.139 5 5.277 5 5.5 5h3zM14.983 5.006a4.75 4.75 0 0 1 4.511 4.51c.006.122.006.26.006.484s0 .362-.006.483a4.75 4.75 0 0 1-4.51 4.511c-.122.006-.26.006-.484.006h-3v-1.5h3c.24 0 .334 0 .41-.004a3.25 3.25 0 0 0 3.086-3.087A10 10 0 0 0 18 10c0-.24 0-.334-.004-.41a3.25 3.25 0 0 0-3.087-3.086A10 10 0 0 0 14.5 6.5h-3V5h3c.223 0 .362 0 .483.006'
        }
      />
      <path fill={'currentColor'} d={'M14.5 10.75h-9v-1.5h9z'} />
    </svg>
  )
}

export function IconNumberedList({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'M3.5 11a2 2 0 0 1 2 2c0 .605-.258 1.083-.567 1.45-.297.35-.676.639-.983.868l-.238.182H5.5V17h-4v-.75c0-.586.3-1.03.598-1.342.288-.302.663-.573.952-.789.318-.239.564-.435.736-.639.16-.188.214-.335.214-.48a.5.5 0 0 0-1 0H1.5a2 2 0 0 1 2-2M18 15.5H7.5V14H18zM18 10.75H7.5v-1.5H18zM4.5 9H3V5.595A3 3 0 0 1 1.5 6V4.5A1.5 1.5 0 0 0 3 3h1.5zM18 6H7.5V4.5H18z'
        }
      />
    </svg>
  )
}

export function IconList({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'M4 13.25a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M18.5 15.5h-11V14h11zM4 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M18.5 10.75h-11v-1.5h11zM4 3.75a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M18.5 6h-11V4.5h11z'
        }
      />
    </svg>
  )
}

export function IconQuote({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'M18 16.5H5V15h13zM18 12.5H5V11h13zM4.501 4l-.05.004a2.138 2.138 0 0 0-.923.316c-.306.194-.665.542-.868 1.211q.166-.03.34-.031a2 2 0 1 1-2 2v-.75c0-1.984.8-3.108 1.723-3.695a3.64 3.64 0 0 1 1.715-.553l.039-.002h.022zM10.001 4l-.05.004a2.138 2.138 0 0 0-.923.316c-.306.194-.665.542-.868 1.211q.165-.03.34-.031a2 2 0 1 1-2 2v-.75c0-1.984.8-3.108 1.723-3.695a3.64 3.64 0 0 1 1.714-.553l.04-.002h.022zM18 8.5h-5.5V7H18z'
        }
      />
    </svg>
  )
}

export function IconIndent({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'M17.125 7.618c1.833 1.059 1.833 3.705 0 4.764l-7.25 4.185-.75-1.298 7.25-4.187a1.3 1.3 0 0 0 .377-.332H1.5v-1.5h15.253a1.25 1.25 0 0 0-.378-.333l-7.25-4.186.75-1.298z'
        }
      />
    </svg>
  )
}

export function IconOutdent({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'm10.875 4.731-7.25 4.186q-.232.136-.378.333H18.5v1.5H3.248q.146.197.377.332l7.25 4.187-.75 1.298-7.25-4.185c-1.833-1.059-1.833-3.705 0-4.764l7.25-4.185z'
        }
      />
    </svg>
  )
}

export function IconCode({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'm12.728 2.182-4 16-1.455-.364 4-16zM6.375 6.752l-4.5 2.599a.75.75 0 0 0 0 1.298l4.5 2.598-.75 1.299-4.5-2.598c-1.5-.866-1.5-3.031 0-3.897l4.5-2.598zM18.875 8.05c1.5.867 1.5 3.032 0 3.898l-4.5 2.598-.75-1.299 4.5-2.598a.75.75 0 0 0 0-1.298l-4.5-2.6.75-1.298z'
        }
      />
    </svg>
  )
}

export function IconAttach({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'M11.062 2.868a3.76 3.76 0 0 1 5.12-1.366 3.723 3.723 0 0 1 1.373 5.101l-.001-.001-5.574 9.605c-.223.384-.362.625-.503.82a4.766 4.766 0 0 1-5.82 1.551c-.22-.099-.46-.238-.846-.46-.387-.221-.628-.359-.825-.5a4.71 4.71 0 0 1-1.561-5.793c.1-.22.24-.46.463-.844l5.2-8.96 1.298.754-5.201 8.96c-.241.414-.334.576-.396.712a3.21 3.21 0 0 0 1.067 3.95c.122.087.283.181.7.42.418.24.58.333.718.394a3.266 3.266 0 0 0 3.986-1.06c.087-.121.181-.282.422-.697l5.576-9.605.105-.203a2.223 2.223 0 0 0-.928-2.843 2.26 2.26 0 0 0-2.951.626l-.125.192-5.576 9.604c-.121.21-.193.335-.24.432-.045.089-.043.105-.04.088a.24.24 0 0 0 .048.178 1 1 0 0 0 .08.059c.09.06.215.132.426.253.21.12.336.193.433.24a1 1 0 0 0 .093.04.26.26 0 0 0 .188-.05 1 1 0 0 0 .058-.079 8 8 0 0 0 .255-.423l5.2-8.959 1.298.753-5.2 8.96c-.112.19-.214.368-.31.509-.099.147-.222.303-.392.433-.368.28-.833.403-1.291.343a1.8 1.8 0 0 1-.555-.178c-.153-.075-.33-.177-.523-.287a9 9 0 0 1-.513-.308 1.8 1.8 0 0 1-.434-.39 1.74 1.74 0 0 1-.348-1.29c.028-.213.102-.396.18-.555.076-.153.178-.33.29-.522z'
        }
      />
    </svg>
  )
}

export function IconImage({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={'M5.75 7a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5'}
      />
      <path
        fill={'currentColor'}
        d={
          'M16.25 3.5A2.75 2.75 0 0 1 19 6.25v7.5a2.75 2.75 0 0 1-2.75 2.75H3.75A2.75 2.75 0 0 1 1 13.75v-7.5A2.75 2.75 0 0 1 3.75 3.5zm-2.525 6.231a1.25 1.25 0 0 0-1.45 0v.001L4.83 15H16.25c.69 0 1.25-.56 1.25-1.25v-1.333zM3.75 5c-.69 0-1.25.56-1.25 1.25v7.5c0 .32.122.613.32.834l8.587-6.076a2.75 2.75 0 0 1 3.187 0l2.906 2.068V6.25c0-.69-.56-1.25-1.25-1.25z'
        }
      />
    </svg>
  )
}

export function IconSend({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'M3.754 5.158C2.313 2.71 5.076-.05 7.522 1.394l10.626 6.24h.003c1.8 1.065 1.798 3.67-.001 4.735h-.002L7.523 18.607h-.001c-2.446 1.442-5.209-1.317-3.767-3.765l.001-.002L6.627 10 3.755 5.16zM6.76 2.686c-1.112-.657-2.368.597-1.713 1.71l2.88 4.854H14.5v1.5H7.927l-2.88 4.855c-.653 1.113.603 2.365 1.714 1.708h.002l10.623-6.236a1.25 1.25 0 0 0 0-2.152L6.762 2.687z'
        }
      />
    </svg>
  )
}

export function IconSendLater({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path fill={'currentColor'} d={'M10.5 9.5h4V11H9V5.5h1.5z'} />
      <path
        fill={'currentColor'}
        d={
          'M10 2c1.5 0 2.685-.001 3.624.1.952.102 1.742.316 2.418.807.403.293.758.648 1.05 1.051.492.676.706 1.466.808 2.418.101.939.1 2.124.1 3.624s.001 2.685-.1 3.624c-.102.952-.316 1.742-.807 2.418a4.8 4.8 0 0 1-1.051 1.05c-.676.492-1.466.706-2.418.808-.939.101-2.124.1-3.624.1s-2.685.001-3.624-.1c-.952-.102-1.742-.316-2.418-.807a4.8 4.8 0 0 1-1.05-1.051c-.492-.676-.706-1.466-.808-2.418C1.999 12.685 2 11.5 2 10s-.001-2.685.1-3.624c.102-.952.316-1.742.807-2.418a4.8 4.8 0 0 1 1.051-1.05c.676-.492 1.466-.706 2.418-.808C7.315 1.999 8.5 2 10 2m0 1.5c-1.533 0-2.623 0-3.464.09-.827.09-1.32.258-1.696.531a3.3 3.3 0 0 0-.719.719c-.273.375-.441.869-.53 1.696C3.5 7.376 3.5 8.466 3.5 10c0 1.533 0 2.624.09 3.464.09.827.258 1.32.531 1.696.2.276.443.518.719.719.375.273.869.441 1.696.53.84.09 1.93.091 3.464.091 1.533 0 2.624 0 3.464-.09.827-.09 1.32-.258 1.696-.531.276-.2.518-.443.719-.719.273-.375.441-.869.53-1.696.09-.84.091-1.93.091-3.464 0-1.533 0-2.623-.09-3.464-.09-.827-.258-1.32-.531-1.696a3.3 3.3 0 0 0-.719-.719c-.375-.273-.869-.441-1.696-.53-.84-.09-1.93-.091-3.464-.091'
        }
      />
    </svg>
  )
}

export function IconSnippets({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'M12.817 1.557a2.626 2.626 0 0 1 2.625 2.626v3.502L18.2 9.276v1.472l-2.758 1.592v3.503a2.626 2.626 0 0 1-2.625 2.626h-1.344v-1.5h1.344c.622 0 1.125-.505 1.125-1.126v-4.368l2.533-1.463-2.158-1.245-.375-.216V4.183c0-.622-.503-1.126-1.125-1.126h-1.344v-1.5zM8.527 3.044H7.183c-.622 0-1.125.504-1.125 1.126v4.368l-.375.216-2.158 1.245 2.533 1.463v4.368c0 .622.503 1.126 1.125 1.126h1.344v1.5H7.183a2.626 2.626 0 0 1-2.625-2.626v-3.503L1.8 10.735V9.264l2.758-1.592V4.17a2.626 2.626 0 0 1 2.625-2.626h1.344z'
        }
      />
    </svg>
  )
}

export function IconEmoji({ size, ...props }: IconProps) {
  const id = useId()
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 24 24'}
      stroke={'transparent'}
      width={size ?? 24}
      height={size ?? 24}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <g clipPath={'url(#' + id + '-ilinga)'}>
        <path
          fill={'url(#' + id + '-ilingb)'}
          d={'M12 21.375a9.375 9.375 0 1 0 0-18.75 9.375 9.375 0 1 0 0 18.75'}
        />
        <path
          fill={'url(#' + id + '-ilingc)'}
          d={'M6.434 15.205a3.125 3.125 0 1 0 0-6.25 3.125 3.125 0 0 0 0 6.25'}
        />
        <path
          fill={'url(#' + id + '-ilingd)'}
          d={'M17.566 15.125a3.125 3.125 0 1 0 0-6.25 3.125 3.125 0 0 0 0 6.25'}
        />
        <path
          fill={'#302C3B'}
          d={
            'M13.32 9.751c1.18-1.314 3.014-1.315 4.195 0 .18.202.288-.016.23-.187-1.147-3.393-3.51-3.393-4.656 0-.057.171.05.388.231.187M6.486 9.751c1.18-1.314 3.014-1.315 4.194 0 .18.202.29-.016.23-.187-1.146-3.393-3.508-3.393-4.655 0-.057.171.05.388.23.187M15.913 13.372c-2.384 1.716-5.445 1.715-7.828 0-.337-.242-.54.02-.43.226 1.829 3.498 6.86 3.497 8.69 0 .108-.206-.093-.468-.432-.226'
          }
        />
      </g>
      <defs>
        <radialGradient
          id={'' + id + '-ilingc'}
          cx={'0'}
          cy={'0'}
          r={'1'}
          gradientTransform={'translate(6.434 12.08)scale(3.125)'}
          gradientUnits={'userSpaceOnUse'}
        >
          <stop stopColor={'#F18D84'} />
          <stop offset={'0.251'} stopColor={'#F29180'} stopOpacity={'0.749'} />
          <stop offset={'0.512'} stopColor={'#F49E73'} stopOpacity={'0.488'} />
          <stop offset={'0.775'} stopColor={'#F8B25F'} stopOpacity={'0.225'} />
          <stop offset={'1'} stopColor={'#FDCA47'} stopOpacity={'0'} />
        </radialGradient>
        <radialGradient
          id={'' + id + '-ilingd'}
          cx={'0'}
          cy={'0'}
          r={'1'}
          gradientTransform={'translate(17.566 12)scale(3.125)'}
          gradientUnits={'userSpaceOnUse'}
        >
          <stop stopColor={'#F18D84'} />
          <stop offset={'0.251'} stopColor={'#F29180'} stopOpacity={'0.749'} />
          <stop offset={'0.512'} stopColor={'#F49E73'} stopOpacity={'0.488'} />
          <stop offset={'0.775'} stopColor={'#F8B25F'} stopOpacity={'0.225'} />
          <stop offset={'1'} stopColor={'#FDCA47'} stopOpacity={'0'} />
        </radialGradient>
        <linearGradient
          id={'' + id + '-ilingb'}
          x1={'12'}
          x2={'12'}
          y1={'21.375'}
          y2={'2.625'}
          gradientUnits={'userSpaceOnUse'}
        >
          <stop stopColor={'#FFA027'} />
          <stop offset={'0.272'} stopColor={'#FFC151'} />
          <stop offset={'0.763'} stopColor={'#FFC93F'} />
          <stop offset={'1'} stopColor={'#FFE261'} />
        </linearGradient>
        <clipPath id={'' + id + '-ilinga'}>
          <path fill={'#fff'} d={'M2 2h20v20H2z'} />
        </clipPath>
      </defs>
    </svg>
  )
}

export function IconAI({ size, ...props }: IconProps) {
  return (
    <svg
      viewBox={'0 0 54 54'}
      fill="currentColor"
      width={size ?? 54}
      height={size ?? 54}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={
          'M9.45 32.4C9.45 36.1279 12.4721 39.15 16.2 39.15V41.85C12.4721 41.85 9.45 44.8721 9.45 48.6H6.75C6.75 44.8721 3.72792 41.85 0 41.85V39.15C3.72792 39.15 6.75 36.1279 6.75 32.4H9.45Z'
        }
      />
      <path
        d={
          'M29.025 0C29.025 10.811 37.789 19.575 48.6 19.575V23.625C37.789 23.625 29.025 32.389 29.025 43.2H24.975C24.975 32.389 16.211 23.625 5.4 23.625V19.575C16.211 19.575 24.975 10.811 24.975 0H29.025ZM27 9.57129C24.6251 14.9229 20.3229 19.2251 14.9713 21.6C20.3236 23.9752 24.6253 28.2787 27 33.6313C29.375 28.278 33.678 23.975 39.0313 21.6C33.6787 19.2253 29.3752 14.9236 27 9.57129Z'
        }
      />
    </svg>
  )
}

export function IconPopOut({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'M17.25 9.5a2.25 2.25 0 0 1 2.25 2.25v3A2.25 2.25 0 0 1 17.25 17h-5.5a2.25 2.25 0 0 1-2.25-2.25v-3a2.25 2.25 0 0 1 2.25-2.25zm-5.5 1.5a.75.75 0 0 0-.75.75v3c0 .414.336.75.75.75h5.5a.75.75 0 0 0 .75-.75v-3a.75.75 0 0 0-.75-.75z'
        }
      />
      <path
        fill={'currentColor'}
        d={
          'M12.75 3a2.75 2.75 0 0 1 2.75 2.75V7.5H14V5.75c0-.69-.56-1.25-1.25-1.25h-9.5C2.56 4.5 2 5.06 2 5.75v5.5c0 .69.56 1.25 1.25 1.25H7.5V14H3.25A2.75 2.75 0 0 1 .5 11.25v-5.5A2.75 2.75 0 0 1 3.25 3z'
        }
      />
    </svg>
  )
}

export function IconPopIn({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 16}
      height={size ?? 16}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'M16.25 3.5A2.75 2.75 0 0 1 19 6.25v7.5a2.75 2.75 0 0 1-2.75 2.75H3.75A2.75 2.75 0 0 1 1 13.75v-7.5A2.75 2.75 0 0 1 3.75 3.5zm-5 7a.75.75 0 0 0-.75.75V15h5.75c.69 0 1.25-.56 1.25-1.25V10.5zM3.75 5c-.69 0-1.25.56-1.25 1.25v7.5c0 .69.56 1.25 1.25 1.25H9v-3.75A2.25 2.25 0 0 1 11.25 9h6.25V6.25c0-.69-.56-1.25-1.25-1.25z'
        }
      />
    </svg>
  )
}

export function IconClose({ size, ...props }: IconProps) {
  return (
    <svg
      viewBox={'0 0 24 24'}
      fill={'none'}
      width={size ?? '24'}
      height={size ?? '24'}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={
          'M17.2928 5.29291C17.6833 4.90242 18.3164 4.90247 18.7069 5.29291C19.0974 5.68343 19.0974 6.31645 18.7069 6.70697L13.4139 11.9999L18.7069 17.2929C19.0974 17.6834 19.0974 18.3164 18.7069 18.707C18.3164 19.0975 17.6834 19.0975 17.2928 18.707L11.9999 13.414L6.70691 18.707C6.31639 19.0975 5.68337 19.0975 5.29285 18.707C4.90241 18.3164 4.90235 17.6834 5.29285 17.2929L10.5858 11.9999L5.29285 6.70697C4.90241 6.31644 4.90235 5.68341 5.29285 5.29291C5.68334 4.90242 6.31638 4.90247 6.70691 5.29291L11.9999 10.5859L17.2928 5.29291Z'
        }
        fill={'var(--color-icon-base-default, #707070)'}
      />
    </svg>
  )
}

export function IconTrash({ size, ...props }: IconProps) {
  return (
    <svg
      viewBox={'0 0 20 20'}
      fill={'none'}
      width={size ?? '20'}
      height={size ?? '20'}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={
          'M13.03 9.03 11.06 11l1.97 1.97-1.06 1.06L10 12.06l-1.97 1.97-1.06-1.06L8.94 11 6.97 9.03l1.06-1.06L10 9.94l1.97-1.97z'
        }
        fill={'currentColor'}
      />
      <path
        d={
          'M8.052 1.125c.866-1.5 3.031-1.5 3.897 0L13.61 4H19.5v1.5h-2.095l-1.428 10.617a2.75 2.75 0 0 1-2.725 2.383H6.749a2.75 2.75 0 0 1-2.726-2.383L2.595 5.5H.5V4h5.893zM5.51 15.917A1.25 1.25 0 0 0 6.749 17h6.503a1.25 1.25 0 0 0 1.238-1.083L15.893 5.5H4.107zm5.14-14.042a.75.75 0 0 0-1.24-.088l-.06.088L8.125 4h3.753z'
        }
        fill={'currentColor'}
      />
    </svg>
  )
}

export function IconChevron({ size, ...props }: IconProps) {
  return (
    <svg
      viewBox={'0 0 10 6'}
      fill={'none'}
      width={size ?? '10'}
      height={size ?? '6'}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={'M9 1L5 5L1 1'}
        stroke={'currentColor'}
        strokeLinecap={'round'}
        strokeLinejoin={'round'}
      />
    </svg>
  )
}
