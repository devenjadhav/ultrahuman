import {
  IconArrowDownLine,
  IconArrowForward,
  IconArrowLeft,
  IconArrowReply,
  IconArrowsReplyAll,
  IconCaretLargeLeft,
  IconCaretLargeRight,
  IconCaretSmallDown,
  IconCaretSmallUp,
  IconCheck,
  IconClockSnooze,
  IconDotsThreeHorizontal,
  IconLegacyActionChevronDown,
  IconLegacyActionChevronUp,
  IconLegacyDoubleCheck,
  IconLegacyForwardMessage,
  IconLegacyReplyAllMessage,
  IconLegacyReplyMessage,
  IconLegacySingleCheck,
  IconSingleCheck,
  IconPaperclip,
  IconX,
} from '@ultrahuman/ui/icons'

const glyphs = {
  ArrowReply: IconArrowReply,
  ArrowsReplyAll: IconArrowsReplyAll,
  ArrowForward: IconArrowForward,
  ArrowLeft: IconArrowLeft,
  ArrowDownLine: IconArrowDownLine,
  Check: IconCheck,
  SingleCheck: IconSingleCheck,
  LegacySingleCheck: IconLegacySingleCheck,
  LegacyActionChevronUp: IconLegacyActionChevronUp,
  LegacyActionChevronDown: IconLegacyActionChevronDown,
  LegacyDoubleCheck: IconLegacyDoubleCheck,
  LegacyReply: IconLegacyReplyMessage,
  LegacyReplyAll: IconLegacyReplyAllMessage,
  LegacyForward: IconLegacyForwardMessage,
  ClockSnooze: IconClockSnooze,
  X: IconX,
  CaretSmallDown: IconCaretSmallDown,
  CaretSmallUp: IconCaretSmallUp,
  CaretLargeLeft: IconCaretLargeLeft,
  CaretLargeRight: IconCaretLargeRight,
  DotsThreeHorizontal: IconDotsThreeHorizontal,
  Paperclip: IconPaperclip,
} as const
export type IconName = keyof typeof glyphs
export function Icon({
  name,
  size = 16,
  legacy,
}: {
  name: IconName
  size?: number
  legacy?: IconName
}) {
  const Glyph = glyphs[name]
  if (!legacy) return <Glyph size={size} />
  const LegacyGlyph = glyphs[legacy]
  return (
    <>
      <Glyph className="MessagePane-origin-icon" size={size} />
      <LegacyGlyph className="MessagePane-classic-icon" />
    </>
  )
}
